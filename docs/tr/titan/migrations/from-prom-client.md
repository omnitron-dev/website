---
sidebar_position: 4
id: "tr/titan/migrations/from-prom-client"
slug: "/tr/docs/titan/migrations/from-prom-client"
title: "prom-client'tan Geçiş"
description: "prom-client yerine titan-metrics kullanımı."
locale: "tr"
canonicalId: "titan/migrations/from-prom-client"
canonicalSha256: "db60f09de1f44c62"
---

# prom-client'tan Geçiş {#from-prom-client}

Bu kılavuz, halihazırda `prom-client` kullanan ve Titan süreç içi (in-process)
enstrümantasyonu ile zaman serisi depolamasına geçmek isteyen uygulamalar içindir.
`titan-metrics` kendi kayıt defterine (registry) sahiptir; `prom-client` için bir
sarmalayıcı (wrapper) veya API'sinin birebir yerini alan (drop-in) bir uyarlama
değildir. Metin dışa aktarımı (exposition) isteğe bağlıdır. Mevcut bir gösterge
panelini değiştirmeden önce metrik adlarını, birimleri, kova (bucket) sınırlarını,
etiketleri ve sayaç (counter) semantiğini kontrol edin.

## Bir bakışta {#at-a-glance}

| `prom-client`                             | `titan-metrics`                                |
| ----------------------------------------- | ---------------------------------------------- |
| `new Registry()`                          | `MetricsService` (DI tarafından sağlanan tekil örnek / singleton) |
| `new Counter({ name, help, labelNames })` | `metrics.recordTyped('counter', name, labels, 1)` |
| `new Gauge(...)`                          | `metrics.recordTyped('gauge', name, labels, v)` |
| `new Histogram({ buckets })`              | `metrics.recordTyped('histogram', name, labels, v)` |
| `register.metrics()`                      | `metrics.getPrometheusText()`                  |
| `collectDefaultMetrics()`                 | `collection: { process: true }` (farklı metrik kümesi) |
| Uygulama başına özel kayıt defteri        | Toplayıcı `appName`; özel örneklerde açık `app` etiketleri |
| (yerleşik depolama yok)                   | Varsayılan olarak bellek; kalıcılık için SQL bağdaştırıcısı + bağlantı + şema |
| (manuel temizleme)                        | `retention: { maxAge: '7d' }` (otomatik)       |
| (manuel dışa aktarım rotası)              | Uygulama HTTP rotası; Netron RPC farklı bir protokoldür |

## Yan yana somut bir örnek {#a-side-by-side-concrete-example}

Şu anda bir HTTP işleyicisini (handler) şu şekilde enstrümante ettiğinizi varsayalım:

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

Titan örneği açık bir sayaç kaydeder. Metot süre ölçümü için, süresini
ölçmek istediğiniz işlemin etrafında `recordTyped('histogram', ...)` kullanın:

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
`@Metrics()` yalnızca örnek `attachMetricsService(instance, service)` aracılığıyla
`MetricsService`'e bağlandığında kayıt yapar — `forRoot()` bunu sizin yerinize
yapmaz. Enjekte edilen servisi kullanan buyruksal (imperative) `recordTyped` yolu
ise ek bir bağlantı gerektirmeden çalışır.
:::

Ham Prometheus metnine ihtiyacınız varsa:

```typescript
const text = await metrics.getPrometheusText();
// Serve from any HTTP route, or expose via the RPC service.
```

## Adım adım geçiş {#step-by-step-migration}

### 1. Modülü kurun, şimdilik `prom-client`'ı koruyun {#1-install-the-module-keep-prom-client-for-now}

```bash
pnpm add @omnitron-dev/titan-metrics
```

Henüz `prom-client`'ı kaldırmayın — bağlantısını en son keseceksiniz.

### 2. Modülü başlatın {#2-boot-the-module}

```typescript
TitanMetricsModule.forRoot({
  appName:    'my-service',
  collection: { enabled: true, process: true, system: false },
  storage:    { type: 'memory' },  // try sqlite/postgres later
})
```

`collection.process: true`, `collectDefaultMetrics()` işlevinin yerini alır —
RSS, heap, CPU ve çalışma süresi (uptime) metriklerini toplar. (Olay döngüsü
gecikmesi [event-loop lag] yerleşik değildir; ihtiyacınız varsa kendiniz bir
gauge kaydedin.)

### 3. Her seferinde bir metriği geçirin {#3-migrate-one-metric-at-a-time}

Mevcut her counter / gauge / histogram için Titan karşılığını yazın:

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

`recordTyped` kanonik API'dir — tek bir çağrıda Prometheus kayıt defterini ve
geçmiş kuyruğunu güncel tutar. Geçmiş, diske yazma (flush) işleminden sonra
sorgulanabilir hale gelir; özel `app` etiketleri açıkça belirtilmelidir. Sayaç
geçmişi, kayıt defterindeki kümülatif değeri değil, iletilen gözlemleri içerir.

### 4. Dışa aktarım rotasını geçirin {#4-migrate-the-exposition-route}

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

Tüm `Counter` / `Gauge` / `Histogram` kullanımları kaldırıldıktan sonra:

```bash
pnpm remove prom-client
```

## Adlandırma kuralları {#naming-conventions}

`prom-client`, `snake_case` kullanır. **`titan-metrics` metrik adlarını
normalize etmez** — `getPrometheusText()` adı tam olarak kaydettiğiniz haliyle
dışa aktarır. Prometheus metrik adları yalnızca `[a-zA-Z0-9_:]` karakterlerini
içerebilir; bu nedenle `users.created.total` gibi noktalı bir ad olduğu gibi
dışa aktarılır ve **geçersiz** bir çıktı üretir.

Çağrı noktasında `snake_case` kullanın:

| Kaydettiğiniz ad         | Prometheus dışa aktarımı    |
| ------------------------ | --------------------------- |
| `users_created_total`    | `users_created_total`       |
| `http_request_duration`  | `http_request_duration`     |
| `orders_processed_total` | `orders_processed_total`    |

Yerleşik toplayıcılar zaten bu kurala uyar (`rpc_requests_total`,
`heap_used_bytes`, …); özel metriklerinizin sorunsuz taranabilmesi (scrape)
için siz de bu kurala uyun.

## Etiketler {#labels}

`prom-client` ile aynı tavsiye geçerlidir: etiket kardinalitesini düşük tutun.

- **İyi:** `tier`, `region`, `status`, `route`, `version`.
- **Kötü:** `userId`, `requestId`, `email` — her değer yeni bir zaman serisi
  oluşturur.

`titan-metrics` yüksek kardinaliteli etiketleri sorunsuz kabul eder ve
depolama arka ucunuz hızla dolar. Disiplin, çağrı noktalarından başlar.

## Histogramlar {#histograms}

`prom-client` her histogram için ayrı kovalar (buckets) belirlemenize olanak
tanır. `titan-metrics` ise bunun yerine **kayıt defteri genelinde** tek bir kova
kümesi uygular: `recordTyped('histogram', …)` kayıt defterinin yapılandırılmış
kovalarına göre kayıt yapar (kayıt defteri özel bir `buckets` dizisiyle
oluşturulmadığı sürece varsayılan bir küme kullanılır) — çağrı başına kova
argümanı yoktur.

Genellikle beş ila on kova idealdir. Her kova ayrı bir zaman serisidir; bu
nedenle gereğinden fazla kova tanımlamanın gerçek bir maliyeti vardır.

## Varsayılan metrikler {#default-metrics}

| `prom-client`                       | `titan-metrics`                            |
| ----------------------------------- | ------------------------------------------ |
| `collectDefaultMetrics()`           | `collection: { process: true }`            |
| `collectDefaultMetrics({ register })` | (kayıt defteri modül tarafından yönetilir; geçirilecek bir şey yok) |
| heap / RSS / CPU / uptime           | `collection.process` aracılığıyla dahildir; `collection.interval` (varsayılan 5sn) aralığında örneklenir. Olay döngüsü gecikmesi / GC / FD'ler yerleşik değildir. |

## Kalıcılık — `prom-client`'ın yapmadığı kısım {#persistence--the-bit-prom-client-doesnt-do}

`titan-metrics`, örnekleri `storage.flushInterval` (varsayılan `5_000` ms)
üzerinden yapılandırılabilir bir sıklıkla depolama arka ucuna aktarır (flush).
Bu sayede uygulamanızın içinden sorgulama yapabilirsiniz:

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
- Kendi metriklerini okuyan **otomatik kademeli düşürme (auto-degradation) mantığı**.
- Uygulamaya ait bir Kysely bağlantısı ve şemasıyla birlikte
  `PostgresMetricsStorage` sağlayarak **paylaşılan SQL geçmişi**. `storage.type`
  bir URL veya otomatik filo replikasyon ayarı değildir.

`'memory'` arka ucu sınırlı ve geçicidir (volatile). Yine de CPU ve bellek
tüketir; halka (ring) sınırı, bağımsız kayıt defterinin etiket kardinalitesini
sınırlandırmaz.

## Neler farklı {#whats-different}

- **Ayrı kayıt defteri ve geçmiş.** DI, modül için bir servis sağlar;
  çağıranlar bağımsız `MetricsRegistry` örnekleri de oluşturabilir. `appName`
  bir kayıt defteri ad alanı (namespace) oluşturmaz veya özel örnekleri yeniden
  etiketlemez.
- **Tipli oluşturucular (typed builders) yerine `recordTyped`.** Daha az söz
  kalabalığı ve daha az önceden bildirilmiş nesne sunar, ancak etiket kümesinin
  bildirimle eşleştiğine dair derleme zamanı garantisini kaybedersiniz.
- **`@Metrics()` dekoratörü** bir Netron metodunu sabit `rpc_requests_total` /
  `rpc_request_duration_seconds` / `rpc_errors_total` kümesiyle otomatik olarak
  enstrümante eder. Yalnızca isteğe bağlı bir metot etiketi dizesi alır ve
  `attachMetricsService` gerektirir. Geçmişe değil, yalnızca kayıt defteri
  metriklerine yazar. `collection.rpc: true` bu dekoratörü veya ara yazılımı
  (middleware) yüklemez.

## Ayrıca bakınız {#see-also}

- [`titan-metrics`](../modules/metrics.mdx) — tam başvuru kılavuzu
- [En İyi Uygulamalar / Gözlemlenebilirlik](../best-practices/observability.md)
- [`titan-telemetry-relay`](../modules/telemetry-relay.mdx) —
  çevrimdışı/uç (offline/edge) dağıtımlar için sakla-ve-ilet (store-and-forward) aktarımı
