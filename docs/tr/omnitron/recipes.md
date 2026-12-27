---
sidebar_position: 13
id: "tr/omnitron/recipes"
slug: "/tr/docs/omnitron/recipes"
title: "Tarifler"
description: "Yaygın çoklu süreç örüntüleri için adım adım çözümler."
locale: "tr"
canonicalId: "omnitron/recipes"
canonicalSha256: "fd7e9ee1228310f4"
---

# Tarifler {#recipes}

Üretim ortamında sıkça tekrarlanan operasyonel yapılar için
kopyala-uyarla örüntüleri. Her tarif, topolojiyi, bunu
somutlaştıran `defineSystem` yapısını ve bilmeye değer
kritik noktaları gösterir.

Metin boyunca genel örnek adları kullanılmıştır: kendi alanınıza
uygun olanlarla değiştirin.

## 1. Akış tabanlı fan-in (veri alma → birleştirme → sunma) {#1-stream-based-fan-in-ingest--aggregate--serve}

**Ne zaman kullanılır:** birçok harici kaynaktan (borsa
WebSocket'leri, IoT sensörleri, iş ortağı API'leri) akan gerçek
zamanlı verilerin depolanmadan ve sunulmadan önce birleştirilmesi
gerektiğinde.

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
  tutar ve ham tick verilerini bir Redis akışına yayımlar. Tek
  örnek olarak çalışır (N podun her birinin aynı borsa WS
  bağlantısını açmasını istemezsiniz).
- **`stream-aggregator`** — akışı tüketir, VWAP / sembol bazlı
  özetleri hesaplar, Postgres ve önbelleğe yazar. Bir tüketici
  grubuyla tek örnek olarak çalışması, daha sonra yeni örnekler
  ekleyerek yatayda ölçeklemenizi sağlar.
- **`ohlcv-aggregator`** — CPU yoğunluklu mum üretimi
  (5m / 1h / 1d). P2C yük dengelemeli N worker'dan oluşan bir havuz.
- **`http`** — genel okuma API'si ve `topology.access` üzerinden
  ohlcv havuzuna iş dağıtan `@Cron` tetikleyicileri.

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
  shutdown: { priority: 20, timeout: 15_000, drainConnections: true },
});
```

Ters bağımlılık sırasıyla boşaltılır: önce http yeni istek kabul
etmeyi durdurur, ardından ohlcv işlenmekte olan mumları tamamlar,
sonra birleştiriciler akışı boşaltır ve son olarak collector WS
bağlantılarını kapatır.

### Neden pub/sub yerine Redis Streams? {#why-redis-streams-not-pubsub}

- **Kalıcılık** — XADD veriyi kalıcı olarak saklar; aboneler
  bağlantıyı kesip son onaylanan (ack) kimlikten devam edebilir.
- **Tüketici grupları** — birden fazla birleştirici pod, en az
  bir kez teslimat (at-least-once delivery) garantisiyle işi
  paylaşabilir.
- **Yeniden oynatma (Replay)** — bir birleştiriciyi daha önceki
  bir akış kimliğinden yeniden çalıştırarak hata ayıklama
  yapabilirsiniz.

Pub/sub ateşle-ve-unut mantığıyla çalışır — önbellek geçersiz
kılma için uygundur ancak kaybetmeyi göze alamayacağınız ham
veriler için yanlıştır.

### Kritik noktalar {#gotchas}

- **Tek collector süreci.** Collector'ı `instances: 2` olarak
  ölçeklerseniz her ikisi de aynı borsaya bağlanır — ya hız
  sınırlarına (rate limit) takılırsınız ya da yinelenen tick
  verileri alırsınız.
- **Akış birikmesi.** Birleştirici geride kalırsa XADD bir
  noktada başarısız olur veya akış sınırsız şekilde büyür. Akış
  uzunluğunu (`XLEN`) izleyin ve üretici tarafında bir `MAXLEN ~`
  kırpma sınırı belirleyin.
- **Sıralı yeniden başlatmada tüketici grubu kimlik çakışmaları.**
  Yeniden dengelemenin temiz olması için kararlı tüketici
  kimlikleri kullanın. Omnitron, yönetilen her sürece
  `OMNITRON_APP_NAME` (ve yığın modunda ek olarak
  `OMNITRON_PROJECT` / `OMNITRON_STACK`) enjekte eder — tüketici
  kimliğini her açılışta rastgele üretilen bir değer yerine
  bunlardan türetin. (Örnek başına `OMNITRON_INSTANCE_ID` yoktur;
  havuz örnekleri ortam değişkeni üzerinden tekil olarak
  adreslenemez, bu da burada akış tüketicilerini tek örnek olarak
  tutmak için bir başka nedendir.)

## 2. P2C dengelemeli CPU yoğunluklu worker havuzu {#2-cpu-bound-worker-pool-with-p2c-balancing}

**Ne zaman kullanılır:** maliyetli CPU işi gerektiren istek
yollarında (görsel dönüştürme, video kodlama, ZK kanıt üretimi,
ML çıkarımı, mum birleştirme).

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

Orkestratörün yük dengeleyicisi **iki seçenek gücü
(power-of-two-choices)** yöntemini kullanır: rastgele 2 worker
seçer, işi daha az yüklü olana yönlendirir. Hesaplaması ucuzdur,
neredeyse optimum denge sağlar — dengesiz yük altında round-robin
yönteminden daha iyi performans verir.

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

### Kritik noktalar {#gotchas-1}

- **Worker'lar çağrılar arasında durumsuz (stateless) olmalıdır.**
  Havuz dağıtımı herhangi bir worker'ı seçer — bir istek bir
  sonraki istek için worker belleğinde durum saklarsa tutarsızlık
  yaşarsınız.
- **Worker başına ağır başlatma maliyeti.** N adet fork, süreç
  içi her modülün N kopyası anlamına gelir — Sharp / Tensorflow
  vb. orantılı olarak RAM tüketir. `instances` değerini doğru
  boyutlandırın.
- **`topology.access` zorunludur.** Onsuz worker servisi
  üzerindeki `queryInterface` hiçbir şey döndürmez — http süreci
  sessizce süreç içi çalışmaya geri döner ve havuzun neden boşta
  beklediğini anlamaya çalışırsınız.

## 3. Zamanlayıcı tarafından tetiklenip havuza dağıtılan işler {#3-scheduler-triggered-work-dispatched-to-a-pool}

**Ne zaman kullanılır:** periyodik CPU işleri için (gecelik mum
üretimi, rapor özetleme, önbellek ön ısıtma).

### Topoloji {#topology-2}

Zamanlayıcı http sürecinde (veya her zaman açık olan herhangi bir
süreçte) çalışır; işi `topology` aracılığıyla kardeş bir havuza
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

`@Cron`, `@omnitron-dev/titan-scheduler` paketinden içe aktarılır
(çekirdek `@omnitron-dev/titan` dekoratörlerinden ayrı bir
pakettir). Burada gösterilen 6 alanlı biçim başta bir saniye
alanı içerir; standart 5 alanlı biçim de çalışır.

Örüntü: **zamanlamayı her zaman açık süreçler tutar; işi
havuzlar yürütür.** Bu sayede http olay döngüsü duyarlı kalır
(yalnızca dağıtım yapar) ve havuz istek trafiğinden yalıtılmış
olur.

### Kritik nokta — zamanlayıcı ana bilgisayarında `instances > 1` {#gotcha--instances--1-on-the-scheduler-host}

Eğer http süreci kendi başına bir havuz olarak çalışıyorsa
(`instances: 4`), `@Cron` her tetiklemede 4 kez çalışır.
Şunlardan birini yapın:

- Zamanlayıcıyı özel, tek örnekli bir süreçte çalıştırın veya
- Her tetiklemede yalnızca tek bir örneğin çalışması için
  dağıtık kilitli `titan-scheduler.persistence` kullanın.

## 4. HTTP RPC yanında WebSocket gerçek zamanlı uygulaması {#4-websocket-realtime-app-alongside-http-rpc}

**Ne zaman kullanılır:** hem istek/yanıt RPC hem de canlı anlık
bildirim (sohbet, bildirimler, panolar) sunan herhangi bir
uygulamada.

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

Tek bir süreç her iki aktarım katmanına da hizmet verir; istemciler
oturum düzenlerine hangisi uygunsa onu kullanabilir. Ağ geçidi
`/api/realtime/` yolunu `:3005` portuna ve `/ws/` yolunu `:3006`
portuna yönlendirir.

### Ağ geçidi kod parçası {#gateway-snippet}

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

`proxy_read_timeout 7d`, uzun ömürlü bağlantıların ağ geçidi
boşta kalma süresinde kopmadan yaşamasını sağlar.

### Kritik noktalar {#gotchas-2}

- **WS üzerinde kimlik doğrulama** yalnızca **yükseltme
  (upgrade) isteğinde** çalışır. Token yenilemesinden sonra WS
  bağlantısını kapatıp yeniden açmak en güvenli örüntüdür — canlı
  bir soketi yeniden doğrulamaya çalışmayın.
- Gerçek zamanlı hizmeti birden fazla poda ölçeklerken **kalıcı
  oturum (sticky session)** kullanın. Ya sticky yük dengeleyici
  kullanın ya da user-id karmasına (hash) göre yönlendirme yapın.
- **`realtime` ve `http` portlarını podlar arasında
  paylaştırmayın.** WS trafiğinin kullanıcının soketini tutan poda
  ulaşması gerekir.

## 5. Çok adımlı yatırma / mutabakat hattı {#5-multi-step-deposit--settlement-pipeline}

**Ne zaman kullanılır:** birden fazla sürece / harici sisteme
yayılan iş akışlarında (ödeme işleme, tedarik zinciri adımları,
çok aşamalı ML hatları).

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
shutdown: { priority: 15, timeout: 10_000, drainConnections: true },
```

Worker `critical: false` olarak yapılandırılmıştır — yokluğu
arka plan servisini (daemon) çökertmez. Başarısız yatırma
işlemleri metrikler aracılığıyla görünür ve bir sonraki yoklamada
yeniden denenir.

### Neden ayrı bir worker süreci? {#why-a-separate-worker-process}

- **Çökme yalıtımı.** Hatalı bir mempool kaydı http katmanını
  değil yalnızca worker'ı sonlandırır.
- **Bağımsız gözlemlenebilirlik.** Worker günlükleri ayrı
  filtrelenebilir; metrikler worker bazında etiketlenir.
- **Yeniden başlatma esnekliği.** `omnitron restart deposit-worker`
  API'yi kesintiye uğratmadan worker'ı yeniden başlatır.

## 6. Görsel dönüştürmeli nesne depolama {#6-object-storage-with-image-transforms}

**Ne zaman kullanılır:** kullanıcıların yüklediği medyaları sunan
ve isteğe bağlı dönüşümler (yeniden boyutlandırma, biçim
dönüştürme, filigran ekleme) uygulayan herhangi bir serviste.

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

### RPC yanında özel rota {#custom-route-alongside-rpc}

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

### Kritik noktalar {#gotchas-3}

- **Özel rotalar RPC kimlik doğrulamasını atlayabilir.** Yukarıdaki
  örnek açıkça `assertAccess('read')` çağrısı yapar. Bunu
  atlamayın — geçmiş, özel verileri sızdıran "herkese açık
  önizleme" rotalarıyla doludur.
- **`maxRequestSize: '10gb'`**, Node varsayılanlarının gerçekçi
  olmadığı nadir yerlerden biridir. Açıkça ayarlayın.
- **Yanıtı akış (stream) olarak gönderin.** Dönüştürülen
  görselleri bellekte tamponlamayın; doğrudan `Response.body`
  hedefine aktarın.

## 7. RLS ile kiracı bazlı veri yalıtımı {#7-per-tenant-data-isolation-via-rls}

**Ne zaman kullanılır:** tek bir Postgres örneğinin birçok kiracıya
ait veriyi tuttuğu ve yalıtımı uygulamanın sağladığı çok kiracılı
(multi-tenant) SaaS sistemlerinde.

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

Dağıtımınızdaki her arka uç **aynı** çağrı sarmalayıcısını
(wrapper) kullanır — böylece çağrı ister http, ister websocket,
ister servisten servise gelsin ilke tutarlı biçimde uygulanır.

### Yönetici işlemleri için RLS'yi atlama {#bypassing-rls-for-admin-operations}

```typescript
@Public({ auth: { roles: ['admin'] } })
@BypassRLS()                                // explicit per-method opt-out
async listAllUsersAcrossTenants() {
  return this.db.selectFrom('users').selectAll().execute();
}
```

`@BypassRLS()` tasarımı gereği dikkat çekicidir — kod inceleme
farklarında (diff) görünür. Denetim sırasında bunu aratın.

## 8. Sıcak yeniden yüklenebilir bakım modu {#8-hot-reloadable-maintenance-mode}

**Ne zaman kullanılır:** planlı kesintiler, acil durum müdahalesi
veya kontrollü seviye düşürme (graceful degradation) durumlarında.

```mermaid
flowchart LR
  Op["Operator: set maintenance flag"] --> R[(Redis)]
  Request["Incoming request"] --> LB["Gateway Lua check"]
  LB -->|"Read flag, cached for 1 second"| R
  LB --> Flag{"Maintenance enabled?"}
  Flag -->|Yes| Page["Serve maintenance.html<br/>HTTP 503"]
  Flag -->|No| Backend["Pass through to backends"]
```

Ağ geçidinin Lua bloğu (bkz. [En İyi Uygulamalar](./best-practices.md#reverse-proxy-with-maintenance-mode-flag-in-redis))
her istekte 1 saniye boyunca önbelleğe alınan bir Redis bayrağını
okur. Bayrağı herhangi bir operatör arayüzünden — CLI, web
uygulaması veya doğrudan `redis-cli` üzerinden — değiştirin.

```bash
# Enable maintenance
redis-cli SET platform:maintenance 1
# Disable
redis-cli DEL platform:maintenance
```

Arka plan servisini yeniden başlatma yok, yük dengeleyiciyi yeniden
yapılandırma yok, anında geçiş.

## 9. Onion yönlendirmeli operatör konsolu {#9-onion-routed-operator-console}

**Ne zaman kullanılır:** herkese açık DNS / TLS kaydına sahip
olmaması gereken hassas operatör arayüzlerinde (yönetici web
uygulaması, olay panoları).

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

`omnitron tor`, tor kapsayıcısı önyüklemesini tamamladıktan sonra
(genellikle 30–90 saniye) `.onion` adreslerini yazdırır.
Anahtarlar kalıcı bir birimde (persistent volume) saklanır; aynı
adres yeniden başlatmalardan sonra da korunur.

Derinlemesine savunma — RBAC'nin yerini tutmaz ancak operatör
arayüzünü herkese açık taramalardan tamamen kaldırır.

## 10. Topoloji üzerinden uygulamalar arası servis ağı {#10-cross-app-service-mesh-via-topology}

**Ne zaman kullanılır:** yalnızca paylaşılan altyapı (veritabanı,
kuyruk) üzerinden değil, diğer uygulamalardaki servisleri doğrudan
çağırması gereken uygulamalarda.

```typescript
// app: ledger
processes: [{
  name: 'http',
  module: './app.module.js',
  topology: { access: ['PriceFeed'] },        // ← from a different app
  // ...
}]

// app: market — exposes PriceFeed
processes: [{
  name: 'http',
  module: './app.module.js',
  topology: { expose: true },                  // ledger can now resolve it
}]
```

Perde arkasında Omnitron, `market` başlatıldığında `PriceFeed`
servisini arka plan servisinin Netron veriyoluna kaydeder.
Ledger'ın `http` sürecine DI aracılığıyla
`createToken('topology:PriceFeed')` altında yük dengelemeli bir
vekil (proxy) enjekte edilir.

URL yok, servis keşif kodu yok, DNS yok — tamamen bildirim
tabanlı (declarative).

## 11. Paylaşılan altyapılı uygulama başına veritabanı {#11-per-app-database-with-shared-infrastructure}

**Ne zaman kullanılır:** altyapı karmaşası yaşamadan veri
yalıtımına ihtiyaç duyan uygulamalarda.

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

Omnitron her iki `database: true` bildirimini görür, tek bir
Postgres kapsayıcısı hazırlar, içinde bir `ledger` veritabanı ve
bir `media` veritabanı oluşturur ve her uygulamaya doğru
veritabanı adını içeren kendi `DATABASE_URL` değerini enjekte eder.

Her uygulama kendi `DATABASE_URL` değerini ortam değişkeninden
okur ve diğerinin varlığından haberi olmaz. Yedeklemeler
diğerine dokunmadan tek bir veritabanını hedefleyebilir.

## 12. Paylaşılan çalışma alanı bağımlılıklarıyla geliştirme ortamında hot-reload {#12-dev-hot-reload-with-shared-workspace-deps}

**Ne zaman kullanılır:** uygulamaları ve paylaşılan kütüphaneleri kaynaktan birlikte geliştirilen bir monorepo söz konusu olduğunda.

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

Bootstrap derleyicisi ve uygulama paketleyicisi (bundler) aynı paket çözümleme politikasını kullanmalıdır. TypeScript çalışma alanı giriş noktaları, göreceli içe aktarmaları ve dekoratörleri dahil olmak üzere derlenen içe aktarma grafiğine aittir. Derlenmiş paketler ve Node yerleşik modülleri harici (external) olarak kalır. Esbuild ardından içe aktarılan çalışma alanı kaynaklarındaki değişiklikleri izler ve etkilenen uygulamayı yeniden derler; kaynak dışa aktaran paketler için ikinci bir kütüphane izleyicisine gerek yoktur.

Paylaşılan bir kütüphane, bağımlılıklarının sahipliğini korur. Yalnızca o kütüphanede tanımlanmış derlenmiş bir paketi içe aktarıyorsa, çalışma zamanı derlemesi tam olarak o çözümlemeyi ve sürümü korumalıdır. Uygulamalar, yalnızca paketlenmiş bir geliştirme girişinin yüklenmesini sağlamak için bu bağımlılıkları tekrarlamamalıdır. Oluşturulan yerel derlemeler çalışma alanı kurulumuyla birlikte hareket eder; sürüm arşivleri ise bağımsız olarak doğrulanmış bağımlılık kapanışını (dependency closure) kullanır.

Bootstrap uygulamaları bu içe aktarma grafiğini kullanır. `watch.directory`, `watch.include` ve `watch.ignore` komut tabanlı uygulamalar için dosya sistemi izleyicisini yapılandırır; buraya dizin eklemek bir bootstrap uygulamasının içe aktarma grafiğini genişletmez. Yalnızca `dist` dışa aktaran bir paket derlenmiş bir bağımlılıktır: içe aktarılmayan `src` dizinini düzenlemek, tüketiciyi otomatik olarak yeniden derleyemez.

Bir geliştirme kurulumunu kabul etmeden önce, yalıtılmış bir test düzeneğinde (fixture) paylaşılan bir kütüphaneyi değiştirin ve hem yeni bir tanım okumasını hem de uygulama yeniden derlemesini doğrulayın. Başarılı bir sürüm derlemesi tek başına bu kaynak yolunu doğrulamaz. Bir arka uç yükseltmesinden sonra eski bir yerleşik sahip (resident owner), uyumsuz bir tanım derleyicisi kullanmaya devam edebilir. `omnitron backend status` çıktısını inceleyin ve o sahibin kaynak yolunu doğrulayın; onu yalnızca diğer iş yüklerini koruyan ve gözden geçirilmiş bir geçiş süreciyle değiştirin.

## 13. Yığın başına iki veritabanlı dağıtım {#13-two-database-deploy-per-stack}

**Ne zaman kullanılır:** aynı ana makinede çakışma olmadan dev + staging ortamlarını çalıştırırken.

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

Her iki yığın da yan yana çalışır. `omnitron stack start <project> dev` komutu dev yığınını çalıştırır; aynısı staging için de geçerlidir. Aralarında hiçbir durum (state) paylaşımı yoktur.

## 14. RPC yanında webhook alıcısı {#14-webhook-receiver-alongside-rpc}

**Ne zaman kullanılır:** olay gönderen üçüncü taraf hizmetlerle (ödeme sağlayıcıları, git platformları, SaaS bildirimleri) entegre olurken.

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

Desen: **hızlı onayla, asenkron işle.** Üçüncü taraf webhook göndericileri agresif zaman aşımı uygular (genellikle 5 sn); milisaniyeler içinde `200 OK` yanıtı döndürmek sizi yeniden deneme listelerinden uzak tutar.

## Ayrıca bakınız {#see-also}

- [En iyi uygulamalar](./best-practices.md) — tüm tariflerde karşınıza çıkan desenler
- [Yapılandırma](./configuration.md) — burada kullanılan her seçenek
- [Altyapı](./infrastructure.md) — bildirimsel kaynak sağlama
- [Orkestratör](./orchestrator.md) — orkestratörün tüm bunları nasıl çalıştırdığı
