---
sidebar_position: 13
id: "tr/omnitron/recipes"
slug: "/tr/docs/omnitron/recipes"
title: "Reçeteler"
description: "Yaygın çoklu süreç örüntüleri için adım adım çözümler."
locale: "tr"
canonicalId: "omnitron/recipes"
canonicalSha256: "859339e7ecc5329c"
---

# Reçeteler {#recipes}

Üretim ortamında sıkça tekrarlanan operasyonel yapılar için
kopyalayıp uyarlayabileceğiniz örüntüler. Her reçete topolojiyi,
bunu somutlaştıran `defineSystem` yapısını ve bilmeniz gereken
kritik noktaları gösterir.

Örnekler boyunca genel adlar kullanılmıştır: kendi alanınıza
uygun olanlarla değiştirebilirsiniz.

## 1. Stream tabanlı fan-in (alım → toplulaştırma → sunum) {#1-stream-based-fan-in-ingest--aggregate--serve}

**Ne zaman kullanılır:** birçok harici kaynaktan (borsa websocket'leri,
IoT sensörleri, iş ortağı API'leri) gerçek zamanlı veri akışı
geldiğinde; depolama ve sunum öncesinde toplulaştırma gerektiğinde.

### Topoloji {#topology}

```mermaid
flowchart LR
  Ext1[Exchange A WS] -->|tick| C
  Ext2[Exchange B WS] -->|tick| C
  Ext3[Exchange C WS] -->|tick| C

  subgraph App["App: market"]
    C[collector<br/>process]
    SA[stream-aggregator<br/>process]
    O1[ohlcv-aggregator #1]
    O2[ohlcv-aggregator #2]
    H[http<br/>process]
  end

  C -- Redis stream XADD --> RS[(Redis Stream:<br/>raw.ticks)]
  RS -- XREADGROUP --> SA
  SA -- VWAP + write --> DB[(Postgres)]
  SA -- publish --> Cache[(Redis cache)]

  H -- @Cron triggers --> O1
  H -- @Cron triggers --> O2
  O1 -- candle compute --> DB
  O2 -- candle compute --> DB

  Browser -- REST/RPC --> H
  H -- read --> DB
  H -- read --> Cache
```

Her biri farklı bir göreve sahip dört `IProcessEntry`:

- **`collector`** — tek bir süreç tüm harici WS bağlantılarını
  tutar ve ham tick verilerini bir Redis stream'ine yayınlar. Tek
  örnek (instance) olarak çalışır (N adet pod'un her birinin aynı
  borsa WS bağlantısını açmasını istemezsiniz).
- **`stream-aggregator`** — stream'i tüketir, VWAP / sembol bazlı
  özetleri hesaplar, Postgres + önbelleğe yazar. Bir tüketici grubu
  (consumer group) ile çalışan tek örnek, daha sonra yenilerini
  ekleyerek yatay ölçekleme yapmanıza olanak tanır.
- **`ohlcv-aggregator`** — CPU yoğunluklu mum oluşturma
  (5m / 1h / 1d). P2C yük dengelemeli N worker'dan oluşan havuz.
- **`http`** — genel okuma API'si + işi `topology.access` üzerinden
  ohlcv havuzuna dağıtan `@Cron` tetikleyicileri.

### `defineSystem` {#definesystem}

```typescript
export default defineSystem({
  name: 'market',
  version: '1.0.0',
  processes: [
    {
      name: 'http',
      module: './app.module.js',
      transports: { http: { port: 3003, host: '0.0.0.0', cors: true } },
      topology: { access: ['OhlcvAggregatorWorker'] },   // ← consume sibling
      hooks: { afterCreate: wireAuth },
    },
    {
      name: 'collector',
      module: './workers/collector.module.js',
      health: { enabled: true, interval: 15_000, timeout: 10_000 },
    },
    {
      name: 'stream-aggregator',
      module: './workers/stream-aggregator.module.js',
      health: { enabled: true, interval: 15_000, timeout: 5_000 },
    },
    {
      name: 'ohlcv-aggregator',
      module: './workers/ohlcv-aggregator.module.js',
      instances: 2,
      health: { enabled: true, interval: 30_000, timeout: 5_000 },
      topology: { expose: true },                        // ← exposed for siblings
    },
  ],
  shutdown: { timeout: 15_000, drainConnections: true },
});
```

Uygulamalar ters `dependsOn` sırasıyla durdurulur (`defineSystem().shutdown.priority`
şu anda `stopAll()` tarafından kullanılmaz); bu uygulamanın içindeki
süreçler ise çıkmadan önce etkin bağlantılarını ve havuzlarını boşaltır.

### Neden Redis stream'leri (pub/sub değil)? {#why-redis-streams-not-pubsub}

- **Kalıcılık** — XADD veriyi kalıcı olarak saklar; aboneler
  bağlantıyı kesip son onaylanan (ack'd) id'den devam edebilir.
- **Tüketici grupları** — birden fazla aggregator pod'u işi
  en az bir kez teslimat (at-least-once delivery) garantisiyle
  bölüşebilir.
- **Tekrar oynatma (Replay)** — bir aggregator'ı daha önceki bir
  stream id'sinden yeniden çalıştırarak hata ayıklayabilirsiniz.

Pub/sub ateşle-ve-unut (fire-and-forget) modelidir — önbellek
geçersiz kılma için uygundur ancak kaybetmeyi göze alamayacağınız
ham veriler için yanlıştır.

### Dikkat edilecek noktalar {#gotchas}

- **Tek collector süreci.** Collector'ı `instances: 2` olarak
  ölçeklerseniz ikisi de aynı borsaya bağlanır — ya hız sınırlarına
  (rate limit) takılırsınız ya da yinelenen tick verileri alırsınız.
- **Stream birikmesi.** Aggregator geride kalırsa XADD eninde sonunda
  başarısız olur veya stream sınırsız büyür. Stream uzunluğunu
  (`XLEN`) izleyin ve üretici (producer) tarafında `MAXLEN ~`
  kırpma sınırı belirleyin.
- **Kademeli yeniden başlatmada (rolling restart) tüketici grubu ID çakışmaları.**
  Yeniden dengelemenin temiz olması için kararlı tüketici ID'leri
  kullanın. Omnitron yönetilen her sürece `OMNITRON_APP_NAME`
  (ve stack modunda `OMNITRON_PROJECT` / `OMNITRON_STACK`) enjekte
  eder — tüketici id'sini her açılışta rastgele üretilen bir değer
  yerine bunlardan türetin. (Örnek bazlı bir `OMNITRON_INSTANCE_ID`
  yoktur; havuz örnekleri env üzerinden ayrı ayrı adreslenemez,
  bu da stream tüketicilerini burada tek örnek olarak tutmak için
  bir başka nedendir.)

## 2. P2C dengelemeli CPU yoğunluklu worker havuzu {#2-cpu-bound-worker-pool-with-p2c-balancing}

**Ne zaman kullanılır:** pahalı CPU işlemleri gerektiren istek
yolları (görüntü dönüştürme, video kodlama, ZK kanıt üretimi,
ML çıkarımı, mum toplulaştırma).

### Topoloji {#topology-1}

```mermaid
flowchart LR
  HTTP[http process<br/>request thread]
  HTTP -- queryInterface<br/>'topology:Worker' --> Pool
  subgraph Pool["Worker pool"]
    W1[worker #1]
    W2[worker #2]
    W3[worker #3]
  end
  Pool -- power-of-two-choices<br/>pick least-busy of 2 random --> Selected
  Selected --> Compute[CPU work]
  Compute --> HTTP
```

### `defineSystem` {#definesystem-1}

```typescript
processes: [
  {
    name: 'http',
    module: './app.module.js',
    transports: { http: { port: 3000 } },
    topology: { access: ['ImageTransformWorker'] },
  },
  {
    name: 'image-transform',
    module: './workers/image-transform.module.js',
    instances: 4,                          // 4 forks — one CPU core each
    health: { enabled: true, interval: 30_000, timeout: 5_000 },
    topology: { expose: true },            // exposed to siblings
    // Optional autoscaling — pool resizes between 4 and 8:
    scaling: { strategy: 'auto', maxInstances: 8, targetCPU: 70 },
  },
]
```

Orkestratörün yük dengeleyicisi **power-of-two-choices (P2C)**
yöntemini kullanır: rastgele 2 worker seç, daha az yüklü olana
yönlendir. Hesaplaması ucuzdur, optimale yakın denge sağlar —
dengesiz yük altında round-robin'den daha iyi performans gösterir.

### Havuzu çağırma {#calling-the-pool}

```typescript
import { createToken } from '@omnitron-dev/titan/nexus';

const TRANSFORM_POOL_TOKEN = createToken<ImageTransformWorker>('topology:ImageTransformWorker');

@Injectable()
class ImageService {
  constructor(@Inject(TRANSFORM_POOL_TOKEN) private readonly pool: ImageTransformWorker) {}

  async transform(buffer: Buffer, opts: TransformOptions) {
    return this.pool.transform(buffer, opts);   // dispatches to least-busy
  }
}
```

### Dikkat edilecek noktalar {#gotchas-1}

- **Worker'lar çağrılar arasında durumsuz (stateless) olmalıdır.**
  Havuz dağıtımı herhangi bir worker'ı seçer — bir istek bir sonraki
  istek için worker belleğinde durum saklarsa tutarsızlık yaşarsınız.
- **Worker başına ağır başlangıç maliyeti.** N adet fork, süreç içi
  herhangi bir modülün N kopyası demektir — Sharp / Tensorflow vb.
  orantılı olarak RAM tüketir. `instances` değerini doğru boyutlandırın.
- **`topology.access` zorunludur.** Bu olmadan worker servisindeki
  `queryInterface` hiçbir şey döndürmez — http süreci sessizce
  süreç içi çalışmaya geri düşer ve siz havuzun neden boşta
  beklediğini merak edersiniz.

## 3. Zamanlayıcı tarafından tetiklenip havuza dağıtılan işler {#3-scheduler-triggered-work-dispatched-to-a-pool}

**Ne zaman kullanılır:** periyodik CPU işleri (gecelik mum üretimi,
rapor özetleri, önbellek ön ısıtma).

### Topoloji {#topology-2}

Zamanlayıcı (scheduler) http sürecinde (veya her zaman açık herhangi
bir süreçte) çalışır; işi `topology` üzerinden kardeş bir havuza
dağıtır.

```typescript
// In the http process (which holds the scheduler):
@Service('market@1.0.0')
class MarketService {
  constructor(@Inject(OHLCV_POOL_TOKEN) private readonly pool: OhlcvWorker) {}

  @Cron('0 */5 * * * *')                            // every 5 minutes
  async rebuild5MinCandles() {
    const symbols = await this.getActiveSymbols();
    await Promise.all(symbols.map(s => this.pool.rebuildCandle(s, '5m')));
  }

  @Cron('0 0 * * * *')                              // hourly
  async rebuild1HourCandles() {
    /* ... */
  }
}
```

`@Cron` dekoratörü `@omnitron-dev/titan-scheduler` paketinden
içe aktarılır (çekirdek `@omnitron-dev/titan` dekoratörlerinden ayrı
bir pakettir). Burada gösterilen 6 alanlı biçim başta bir saniye
alanı içerir; standart 5 alanlı biçim de çalışır.

Örüntü: **zamanlamayı her zaman açık süreçler tutar; işi havuzlar
yürütür.** Bu sayede http olay döngüsü (event loop) yanıt verebilir
durumda kalır (yalnızca iş dağıtır) ve havuz da istek trafiğinden
izole edilir.

### Dikkat edilecek nokta — zamanlayıcı konağında `instances > 1` {#gotcha--instances--1-on-the-scheduler-host}

Http sürecinin kendisi de bir havuz olarak çalışıyorsa
(`instances: 4`), `@Cron` her tetiklemede 4× kez çalışır. Şunlardan
birini yapın:

- Zamanlayıcıyı özel, tek örnekli bir süreçte çalıştırın veya
- Her tetiklemede yalnızca bir örneğin çalışması için dağıtık
  kilitli `titan-scheduler.persistence` kullanın.

## 4. HTTP RPC yanında WebSocket gerçek zamanlı uygulaması {#4-websocket-realtime-app-alongside-http-rpc}

**Ne zaman kullanılır:** hem istek/yanıt RPC hem de canlı veri itme
(sohbet, bildirimler, panolar) sunan her uygulama.

### `defineSystem` {#definesystem-2}

```typescript
processes: [{
  name: 'http',
  module: './app.module.js',
  critical: true,
  transports: {
    http: {
      port: 3005, host: '0.0.0.0', cors: true,
      requestTimeout:    120_000,
      keepAliveTimeout:   65_000,
      headersTimeout:     70_000,
    },
    websocket: {
      port: 3006, host: '0.0.0.0', path: '/ws',
      keepAlive: { interval: 30_000, timeout: 10_000 },
    },
  },
  hooks: { afterCreate: wireAuth },
}],
```

Tek bir süreç her iki aktarım katmanını (transport) da sunar;
istemciler oturum örüntülerine hangisi uygunsa onu kullanabilir.
Gateway, `/api/realtime/` isteklerini `:3005` portuna ve `/ws/`
isteklerini `:3006` portuna yönlendirir.

### Gateway yapılandırma parçası {#gateway-snippet}

```nginx
upstream realtime_backend { server ${UPSTREAM_REALTIME_HOST}:${UPSTREAM_REALTIME_PORT}; }
upstream realtime_ws      { server ${UPSTREAM_REALTIME_WS_HOST}:${UPSTREAM_REALTIME_WS_PORT}; }

location /api/realtime/ {
  proxy_pass http://realtime_backend;
}

location /ws/ {
  proxy_pass http://realtime_ws;
  proxy_http_version 1.1;
  proxy_set_header Upgrade $http_upgrade;
  proxy_set_header Connection "upgrade";
  proxy_read_timeout 7d;
}
```

`proxy_read_timeout 7d` uzun ömürlü bağlantıların gateway boşta
kalma süresini aşmadan hayatta kalmasını sağlar.

### Dikkat edilecek noktalar {#gotchas-2}

- **WS kimlik doğrulaması** yalnızca **upgrade isteğinde** çalışır.
  Token yenileme (rotation) sonrasında WS bağlantısını kapatıp
  yeniden açmak en güvenli örüntüdür — canlı bir soketi yeniden
  doğrulamaya çalışmayın.
- Gerçek zamanlı servisi birden fazla pod'a ölçeklerken **kalıcı oturum (sticky session)**
  kullanın. Ya sticky yük dengeleyici kullanın ya da user-id hash'ine
  göre yönlendirin.
- **`realtime` ve `http` portlarını pod'lar arasında paylaştırmayın.**
  WS bağlantısı, kullanıcının soketini tutan pod'a ulaşmalıdır.

## 5. Çok adımlı yatırma / mutabakat hattı {#5-multi-step-deposit--settlement-pipeline}

**Ne zaman kullanılır:** birden fazla sürece veya harici sisteme
yayılan iş akışları (ödeme işleme, tedarik zinciri adımları, çok
aşamalı ML hatları).

### Topoloji {#topology-3}

```mermaid
flowchart LR
  External[External daemon] -->|polled| Worker
  subgraph App["App: ledger"]
    HTTP[http process<br/>RPC + scheduler]
    Worker[deposit-worker<br/>process]
  end
  Worker -- ACID transaction --> DB[(Postgres)]
  Worker -- enqueue notification --> Q[(Redis queue)]
  Q --> NotifyWorker[notification consumer]
```

### `defineSystem` {#definesystem-3}

```typescript
processes: [
  {
    name: 'http',
    module: './app.module.js',
    critical: true,
    transports: { http: { port: 3004 } },
    hooks: {
      afterCreate: async (app) => {
        await wireAuth(app);
        // Eager-load wallet providers so first request doesn't pay cold start:
        await app.container.resolveAsync(WALLET_PROVIDER_A);
        await app.container.resolveAsync(WALLET_PROVIDER_B);
        // Hot-reload runtime settings (commission rate, escrow days):
        const settings = await app.container.resolveAsync(RUNTIME_SETTINGS);
        await settings.loadAndApply();
      },
    },
  },
  {
    name: 'deposit-worker',
    module: './workers/deposit-worker.module.js',
    critical: false,
    startupTimeout: 120_000,         // wallet RPC warm-up takes time
    health: { enabled: true, interval: 30_000 },
  },
],
shutdown: { timeout: 10_000, drainConnections: true },
```

Worker `critical: false` olarak tanımlanmıştır — yokluğu daemon'u
çökertmez. Başarısız yatırma işlemleri metrikler üzerinden görünür
hale gelir ve bir sonraki yoklamada (poll) yeniden denenir.

### Neden ayrı bir worker süreci? {#why-a-separate-worker-process}

- **Çökme izolasyonu.** Hatalı bir mempool kaydı http katmanını
  değil yalnızca worker'ı düşürür; çökme sonrası yeniden başlatmalar
  `http` sürecini yeniden başlatmadan `deposit-worker` sürecini tek
  başına kurtarır.
- **Bağımsız gözlemlenebilirlik.** Worker günlükleri ayrı olarak
  filtrelenebilir; metrikler worker bazında etiketlenir.
- **Kademeli uygulama yeniden yükleme.** `omnitron reload ledger`
  komutu her alt süreci `ProcessSupervisor` aracılığıyla sırayla
  döngüye sokar (`omnitron restart <app>` komutunun tekil bir alt
  süreç adını değil, `ledger` gibi üst düzey kayıtlı bir uygulamayı
  hedeflediğini unutmayın).

## 6. Görüntü dönüştürmeli nesne depolama {#6-object-storage-with-image-transforms}

**Ne zaman kullanılır:** kullanıcıların yüklediği medyaları sunan,
isteğe bağlı dönüşümler (yeniden boyutlandırma, biçim dönüştürme,
filigran ekleme) uygulayan her servis.

### Topoloji {#topology-4}

```mermaid
flowchart LR
  Browser -->|GET /render/image/...| HTTP
  subgraph App["App: media"]
    HTTP[http process<br/>3002]
    TW[transform-worker pool<br/>3 instances]
  end
  HTTP -- objectService.get --> S3[(S3-compatible)]
  HTTP -- topology dispatch --> TW
  TW -- Sharp pipeline --> CDN[(transform cache)]
  CDN --> Browser
```

### RPC yanında özel rota (route) {#custom-route-alongside-rpc}

```typescript
processes: [{
  name: 'http',
  module: './app.module.js',
  transports: {
    http: {
      port: 3002,
      requestTimeout: 300_000,             // big uploads
      maxRequestSize: '10gb',
    },
  },
  topology: { access: ['ImageTransformWorker'] },
  customRoutes: [{
    method: 'GET',
    pattern: '/render/image/*',
    handler: async (req: Request): Promise<Response | null> => {
      const url = new URL(req.url);
      if (!url.pathname.startsWith('/render/image/')) return null;

      const { bucketId, objectName } = parsePath(url.pathname);
      const opts = transformService.parseTransformOptions(url.searchParams);

      // SAME auth gate as the RPC path — no auth bypass.
      const bucket = await bucketService.get('default', bucketId);
      if (!bucket.public) {
        const token = extractBearer(req);
        if (!token) return new Response('Unauthorized', { status: 401 });
        const authCtx = await jwtService.verify(token);
        await bucketService.assertAccess(bucket, authCtx, 'read');
      }

      const out = await transformService.render(bucketId, objectName, opts);
      return new Response(out.stream, {
        headers: {
          'content-type':   out.mime,
          'cache-control':  'public, max-age=31536000, immutable',
          'etag':           out.etag,
        },
      });
    },
  }],
}]
```

### Dikkat edilecek noktalar {#gotchas-3}

- **Özel rotalar RPC kimlik doğrulamasını atlayabilir.** Yukarıdaki
  örnek açıkça `assertAccess('read')` çağrısı yapar. Bunu
  atlamayın — tarih özel verileri sızdıran "herkese açık önizleme"
  rotalarıyla doludur.
- **`maxRequestSize: '10gb'`** Node varsayılanlarının gerçekçi
  olmadığı nadir yerlerden biridir. Bunu açıkça belirtin.
- **Yanıtı akış (stream) olarak gönderin.** Dönüştürülen görüntüleri
  bellekte tamponlamayın; doğrudan `Response.body` içine aktarın (pipe).

## 7. RLS ile kiracı bazlı veri izolasyonu {#7-per-tenant-data-isolation-via-rls}

**Ne zaman kullanılır:** tek bir Postgres örneğinin birçok kiracının
(tenant) verisini tuttuğu ve uygulamanın izolasyonu zorunlu kıldığı
çok kiracılı SaaS sistemleri.

### Örüntü {#pattern}

```typescript
import { defineRLSSchema, filter } from '@kysera/rls';   // re-exported by @omnitron-dev/titan-database

// 1. Define the policy — policies are factory functions (filter / allow / validate),
//    and a filter returns a column-value object, not a raw sql`` fragment:
const schema = defineRLSSchema({
  users: {
    policies: [
      filter('read', ctx => ({ tenant_id: ctx.auth.tenantId })),
    ],
  },
});

// 2. Wire the RLS context wrapper
auth: {
  jwt: { enabled: true, tokenCacheTtl: 60_000 },
  invocationWrapper: createRlsInvocationWrapper(),   // sets tenantId in AsyncLocalStorage
},

// 3. Repositories pick it up automatically. Inject the Kysely connection
//    directly with @InjectConnection() (DatabaseManager has no `.connection`
//    getter — it exposes `await db.getConnection()`):
@Injectable()
class UserRepository {
  constructor(@InjectConnection() private db: Kysely<Database>) {}

  async findAll() {
    return this.db.selectFrom('users').selectAll().execute();
    // Kysera RLS plugin auto-adds `WHERE tenant_id = $current_tenant`
  }
}
```

Dağıtık yapınızdaki her arka uç (backend) **aynı** çağrı sarmalayıcısını
(invocation wrapper) kullanır — böylece çağrı http, websocket veya
servisten servise gelse bile politika tek biçimde uygulanır.

### Yönetici işlemleri için RLS'yi atlama {#bypassing-rls-for-admin-operations}

```typescript
@Public({ auth: { roles: ['admin'] } })
@BypassRLS()                                // explicit per-method opt-out
async listAllUsersAcrossTenants() {
  return this.db.selectFrom('users').selectAll().execute();
}
```

`@BypassRLS()` tasarım gereği göze batıcıdır — kod inceleme
farklarında (diff) belirgin şekilde görünür. Denetimler sırasında
bunu arayın.

## 8. Çalışma anında yeniden yüklenebilir bakım modu {#8-hot-reloadable-maintenance-mode}

**Ne zaman kullanılır:** planlı kesintiler, acil durum müdahaleleri
veya kademeli servis düşürme (graceful degradation).

```mermaid
flowchart LR
  Op["Operator: set maintenance flag"] --> R[(Redis)]
  Request["Incoming request"] --> LB["Gateway Lua check"]
  LB -->|"Read flag, cached for 1 second"| R
  LB --> Flag{"Maintenance enabled?"}
  Flag -->|Yes| Page["Serve maintenance.html<br/>HTTP 503"]
  Flag -->|No| Backend["Pass through to backends"]
```

Stack tarafından yönetilen bakım pencereleri için yerleşik stack
bakım komutunu kullanın (veya diğer kiracılara dokunmadan tek bir
kiracıyı bekletmek için [konak tarafından yönetilen genel giriş](./infrastructure.md#host-owned-public-ingress)
üzerinden `[{ "path": "/", "deny": 503 }]` kuralını yayınlayın):

```bash
# Built-in stack maintenance window
omnitron stack maintenance my-project prod on --minutes 15
omnitron stack maintenance my-project prod off

# Or flip a custom gateway Lua Redis flag directly
redis-cli SET platform:maintenance 1
redis-cli DEL platform:maintenance
```

Daemon yeniden başlatma yok, yük dengeleyici yeniden yapılandırması
yok, anında geçiş.

## 9. Onion yönlendirmeli operatör konsolu {#9-onion-routed-operator-console}

**Ne zaman kullanılır:** genel DNS / TLS erişimine açık olmaması
gereken hassas operatör arayüzleri (yönetici web uygulaması, olay
müdahale panoları).

```typescript
infrastructure: {
  services: {
    gateway: { preset: 'openresty', config: { configDir: './infra/nginx' } },
    tor: {
      preset: 'tor',
      config: {
        hiddenServices: [
          { name: 'webapp', virtualPort: 80, target: 'host.docker.internal:9800' },
          { name: 'admin',  virtualPort: 80, target: 'host.docker.internal:8080' },
        ],
      },
    },
  },
},
```

`omnitron tor` komutu tor konteyneri önyüklemesini tamamladıktan
sonra (genellikle 30–90 sn) `.onion` adreslerini yazdırır.
Anahtarlar kalıcı bir birimde (volume) saklanır; aynı adres yeniden
başlatma sonrasında da korunur.

Derinlemesine savunma sağlar — RBAC'nin yerini tutmaz ancak operatör
yüzeyini genel taramalardan tamamen kaldırır.

## 10. Topoloji üzerinden uygulama içi süreç ağı {#10-cross-app-service-mesh-via-topology}

**Ne zaman kullanılır:** tek bir uygulamayı, manuel URL veya port
kullanmadan birbirinin Netron servislerini çağıran özelleşmiş
süreçlere (örneğin bir HTTP ağ geçidi süreci ve ölçeklenmiş bir
worker havuzu) bölmek istediğinizde.

```typescript
// apps/trading/src/bootstrap.ts — one defineSystem({ ... })
processes: [
  // Worker pool exposes PriceFeed inside this application's private Netron bus:
  {
    name: 'market-worker',
    module: './market.module.js',
    instances: 2,
    topology: { expose: true },
  },
  // Sibling HTTP process receives a load-balanced proxy via DI:
  {
    name: 'http',
    module: './http.module.js',
    transports: { http: { port: 3000 } },
    topology: { access: ['PriceFeed'] },
  },
]
```

Omnitron arka planda bu uygulama başlatması için özel bir Netron
ad alanı ve Unix soketi (`rpc.sock`) oluşturur. `http` süreci,
`createToken('topology:PriceFeed')` altında DI aracılığıyla enjekte
edilen yük dengelemeli bir vekil (proxy) alır.

:::note{title="Uygulama sınırı"}
`topology.expose` ve `topology.access` yalnızca **tek bir uygulama
başlatması içinde** çözümlenir (`ApplicationTopology` her uygulamanın
veri yolunu izole eder — bkz. [uygulama servisi izolasyonu](./topology.md#application-service-isolation)).
*Farklı* bir uygulama tarafından barındırılan bir servisi çağırmak
için yapılandırılmış Netron HTTP/WebSocket uç noktasına açıkça
bağlanın (`netron.connect(...)`) veya altyapı üzerinden veri paylaşın.
:::

## 11. Paylaşılan altyapı ile uygulama bazlı veritabanı {#11-per-app-database-with-shared-infrastructure}

**Ne zaman kullanılır:** altyapı karmaşası yaratmadan veri izolasyonuna
ihtiyaç duyan uygulamalar.

```jsonc
// apps/ledger/config/default.json
{
  "omnitron": {
    "database": true,        // ← shared Postgres, dedicated database
    "redis":    true,
    "services": { "notifications": true }
  }
}

// apps/media/config/default.json
{
  "omnitron": {
    "database": true,
    "redis":    true,
    "s3":       true
  }
}
```

Omnitron her iki `database: true` bildirimini görür, tek bir Postgres
konteyneri sağlar, içinde bir `ledger` veritabanı ve bir `media`
veritabanı oluşturur, her uygulamaya doğru veritabanı adıyla kendi
`DATABASE_URL` değerini enjekte eder.

Her uygulama kendi `DATABASE_URL` değerini env'den okur ve diğerinin
varlığından habersizdir. Yedeklemeler diğerine dokunmadan tek bir
veritabanını hedefleyebilir.

## 12. Paylaşılan çalışma alanı bağımlılıklarıyla dev hot-reload {#12-dev-hot-reload-with-shared-workspace-deps}

**Ne zaman kullanılır:** uygulamaları ve paylaşılan kütüphaneleri birlikte doğrudan kaynak koddan geliştirilen bir monorepo.

Proje yapılandırmasına göre göreceli yollarla kaynak giriş noktalarını kullanın:

```typescript
// omnitron.config.ts
export default {
  project: 'media-platform',
  apps: [{ name: 'media', bootstrap: './apps/media/src/bootstrap.ts' }],
};
```

`omnitron.stacks.json` içinde:

```json
{ "dev": { "type": "local", "apps": "all", "watch": true } }
```

```bash
omnitron stack diagnose media-platform dev
omnitron stack start media-platform dev --working-tree
```

Bootstrap derleyicisi ve uygulama paketleyicisi (bundler) aynı paket çözümleme politikasını kullanmalıdır. TypeScript çalışma alanı giriş noktaları, göreceli içe aktarmaları ve dekoratörleri dahil olmak üzere derlenmiş içe aktarma grafiğine (import graph) aittir. Derlenmiş paketler ve Node yerleşik modülleri harici (external) kalır. Ardından Esbuild, içe aktarılan çalışma alanı kaynaklarındaki değişiklikleri gözlemler ve etkilenen uygulamayı yeniden derler; kaynak dışa aktaran paketler için ikinci bir kütüphane izleyicisine (watcher) gerek yoktur.

Paylaşılan bir kütüphane, kendi bağımlılıklarının sahipliğini korur. Yalnızca o kütüphanede bildirilen derlenmiş bir paketi içe aktarıyorsa, çalışma zamanı derlemesi tam olarak o çözümlemeyi ve sürümü korumalıdır. Uygulamalar, yalnızca paketlenmiş bir geliştirme girişinin yüklenmesini sağlamak amacıyla bu bağımlılıkları tekrarlamamalıdır. Üretilen yerel derlemeler çalışma alanı kurulumuyla birlikte taşınır; sürüm arşivleri ise bağımsız olarak doğrulanmış kendi bağımlılık kapanışını (dependency closure) kullanır.

Bootstrap uygulamaları bu içe aktarma grafiğini kullanır. `watch.directory`, `watch.include` ve `watch.ignore` seçenekleri komut tabanlı uygulamalar için dosya sistemi izleyicisini yapılandırır; buraya dizin eklemek bir bootstrap uygulamasının içe aktarma grafiğini genişletmez. Yalnızca `dist` dışa aktaran bir paket derlenmiş bir bağımlılıktır: içe aktarılmayan `src` dizinini düzenlemek tüketiciyi otomatik olarak yeniden derleyemez.

Bir geliştirme kurulumunu kabul etmeden önce, izole bir fixture içinde paylaşılan bir kütüphaneyi değiştirin ve hem yeni bir tanım okumasını hem de uygulamanın yeniden derlenmesini doğrulayın. Başarılı bir sürüm derlemesi tek başına bu kaynak yolunu doğrulamaz. Eski bir yerleşik sahip (resident owner), backend yükseltmesinden sonra hâlâ uyumsuz bir tanım derleyicisi kullanıyor olabilir. `omnitron backend status` çıktısını inceleyin ve o sahibin kaynak yolunu doğrulayın; yalnızca diğer iş yüklerini koruyan, gözden geçirilmiş bir geçiş süreciyle değiştirin.

## 13. Yığın başına iki veritabanlı dağıtım {#13-two-database-deploy-per-stack}

**Ne zaman kullanılır:** aynı sunucuda çakışma olmadan dev + staging ortamlarını çalıştırmak.

```typescript
stacks: {
  dev: {
    type: 'local',
    settings: {
      redisDbOffset:  0,
      portOffsets:    { postgres: 0,  redis: 0,  minio: 0  },
      containerPrefix: 'platform-dev',
    },
  },
  staging: {
    type: 'local',
    settings: {
      redisDbOffset:  5,
      portOffsets:    { postgres: 10, redis: 10, minio: 10 },
      containerPrefix: 'platform-staging',
    },
  },
}
```

Her iki yığın yan yana çalışır. `omnitron stack start <project> dev` komutu dev yığınını çalıştırır; aynı şey staging için de geçerlidir. Hiçbir durumu paylaşmazlar.

## 14. RPC ile birlikte webhook alıcısı {#14-webhook-receiver-alongside-rpc}

**Ne zaman kullanılır:** olay (event) gönderen üçüncü taraf servislerle (ödeme sağlayıcıları, git platformları, SaaS bildirimleri) entegrasyon.

```typescript
processes: [{
  name: 'http',
  module: './app.module.js',
  customRoutes: [{
    method: 'POST',
    pattern: '/webhooks/payments',
    handler: async (req: Request): Promise<Response> => {
      // 1. Verify signature
      const body = await req.text();
      const sig  = req.headers.get('x-signature');
      if (!verifySignature(body, sig)) return new Response('unauthorized', { status: 401 });

      // 2. Idempotency
      const id = JSON.parse(body).id;
      if (await redis.exists(`webhook:processed:${id}`)) {
        return new Response('already processed', { status: 200 });
      }
      await redis.setex(`webhook:processed:${id}`, 86_400, '1');

      // 3. Hand off to a worker (no inline DB writes here)
      await queueClient.publish('payment.event', body);
      return new Response('ok', { status: 200 });
    },
  }],
}]
```

Örüntü: **hızlı onayla, asenkron çalış.** Üçüncü taraf webhook göndericileri agresif zaman aşımı uygular (genellikle 5 sn); milisaniyeler içinde `200 OK` yanıtı döndürmek sizi yeniden deneme listelerinden uzak tutar.

## Ayrıca bakınız {#see-also}

- [En iyi uygulamalar](./best-practices.md) — tüm tariflerde karşılaşılan örüntüler
- [Yapılandırma](./configuration.md) — burada kullanılan her seçenek
- [Altyapı](./infrastructure.md) — bildirimsel kaynak sağlama (provisioning)
- [Orkestratör](./orchestrator.md) — orkestratörün tüm bunları nasıl çalıştırdığı
