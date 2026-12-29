---
sidebar_position: 8
id: "tr/omnitron/infrastructure"
slug: "/tr/docs/omnitron/infrastructure"
title: "Altyapı"
description: "Postgres / Redis / S3 / özel konteynerlerin bildirimsel olarak sağlanması."
locale: "tr"
canonicalId: "omnitron/infrastructure"
canonicalSha256: "fa36922b8881d3ad"
---

# Altyapı {#infrastructure}

Omnitron, altyapıyı **uygulamalarınızın bildirimsel bağımlılıkları** olarak
ele alır. Bir uygulama neye ihtiyacı olduğunu bildirir (bir Postgres veritabanı,
bir Redis örneği, özel bir blokzincir daemon'ı, herhangi bir şey). Sahip olan
yığın eksik servisleri sağlar, bağlantı parametrelerini çözümler ve
uygulama başlangıcında bunları enjekte eder. Bir düğüm tahsisi veya harici olarak yönetilen yığın,
bu servislerin başka bir kopyasını sağlamadan açık bağlantı ayarlarını kullanır.

Yerleşimleri ve bağlamaları incelemek için [topoloji çalışma alanını](./topology.md) kullanın.
Düğümler arası onarım, kaynak duyarlı yerleşim ve veri kurtarma işlemleri
[kontrol düzlemi tasarımını](./resilient-control-plane.md) izler; tek başına bir konteyner sağlamak
bu garantileri uygulamaz.

`apps/omnitron/src/infrastructure/` ile doğrulanmıştır:

:::filetree{title="infrastructure/"}
- `infrastructure.service.ts` — orkestratör servisi
- `service-resolver.ts` — yığın başına doğru sağlayıcıyı seçer
- `container-runtime.ts` — Docker sağlayıcısı
- `stack-infra-manager.ts` — yığın başına yaşam döngüsü
- `server-registry.ts` — bare-metal bağlantı kayıt defteri
- `config-normalizer.ts` — şema doğrulaması
- `host-ingress.service.ts` — Paylaşılan ana makine ingress yaşam döngüsü
- `host-ingress-config.ts` — Ana makine ağ geçidi yapılandırması
- `infrastructure-gate.ts` — hazırlık bariyeri (bağımlılıklar sağlıklı olana kadar uygulama başlangıcını engeller)
- `phantom-endpoint-janitor.ts` — Ölü çözümlemeleri temizler
- `presets/` — yerleşik ön ayarlar (postgres, redis, minio, openresty, tor)
- `runtime/` — Sağlayıcı çalışma zamanı sözleşmeleri
- `types.ts` — genel türler
:::

## İki bildirim katmanı {#two-layers-of-declaration}

| Katman | Ne bildirirsiniz | Nerede |
| ------ | ---------------- | ------ |
| **Ekosistem** | Tüm proje için hangi servislerin mevcut olduğu | `omnitron.config.ts` → `infrastructure: { ... }` |
| **Uygulama** | Bu belirli uygulamanın neye ihtiyacı olduğu | `config/default.json` → `omnitron: { ... }` |

Ekosistem katmanı "5432 portunda bu veritabanlarıyla Postgres çalıştırıyoruz"
der; uygulama katmanı ise "bu ortam değişkenleriyle `main`
veritabanına erişmem gerekiyor" der. Çözümleyici ikisini
birbirine bağlar.

## Altyapı sahipliği {#infrastructure-ownership}

Bağımlılık keşfi bir uygulamanın neye ihtiyacı olduğunu yanıtlar. Her
düğüme bu bağımlılığı sağlama veya migration'larını çalıştırma izni vermez. Bir yığının
`infrastructureOwnership` alanı bu sorumluluğu bildirir:

| Mod | Sorumluluk |
| --- | ---------- |
| `stack` (varsayılan) | Yığın, keşfedilen gereksinimleri altyapı bildirimleriyle birleştirir, servisleri sağlar ve migration'larının sahibi olur |
| `controller` | Oluşturulan yerel bir düğüm tahsisi, uygulamaları denetleyici tarafından sağlanan bağlantı ayarlarını kullanarak başlatır; `managedOrigin` alanı kaynak projeyi/yığını tanımlar |
| `external` | Yığın, uygulamaları açıkça yapılandırılmış mevcut servislere karşı başlatır; sağlama ve migration'ların sahibi harici bir operatördür |

Oluşturulan tahsisler her iki alanı da birlikte içerir:

```typescript
stacks: {
  deployed: {
    type: 'local',
    apps: ['api'],
    infrastructureOwnership: 'controller',
    managedOrigin: { project: 'sample', stack: 'test' },
  },
}
```

Denetleyici, kaynak yığının altyapısından sorumlu olmaya devam eder. Düğüm
tahsisinin yeniden başlatılması, uygulama gereksinimlerini yeni
`sample/deployed` konteynerleri olarak yeniden yorumlamamalı, varsayılan veritabanı/Redis uç noktalarını ikame etmemeli veya
migration'ları yeniden çalıştırmamalıdır. Oluşturulan tahsis, çözümlenmiş uygulama yapılandırmasını
ve açık kaynak bağlamasını korur. Bu durum Omnitron'un sağlama ve migration
aşamalarını yönetir; uygulama sahipliğindeki başlangıç kancaları hâlâ uygulamanın kendi
yapılandırmasını izler ve aynı sahiplik politikasına uymalıdır.

Sahip olmayan modlar yalnızca yerel uygulama tahsisleri için geçerlidir, denetleyicinin
uzak/küme yığını için geçerli değildir. Yığın düzeyindeki altyapı bildirimlerini ve
`serviceOverrides` ayarlarını reddeder, diğer yığınlara ait ekosistem varsayılanlarını yok sayarlar;
uygulama bağlantılarını açıkça sağlayın. Sahip olan bir
yığın, yalnızca bazı bağımlılıklar harici olduğunda servis başına harici geçersiz kılmaları yine de kullanabilir. Sahiplik tanılamaları bu durumları kullanılamayan bir
Docker daemon'ından ayırt eder. Harici hazırlık durumu; uç nokta erişilebilirliği,
kimlik bilgileri ve şema uygun kontrollerle doğrulanana kadar **bilinmiyor** olarak kalır; sağlamayı atlamak
bir veritabanının hazır olduğunun kanıtı değildir.

Bir sahiplik yenilemesi, bir yığın sahip olmayan hale geldiğinde eskimiş süreç içi izleyicileri serbest bırakabilir. Konteynerleri durdurmaz veya kaldırmaz, birimleri değiştirmez ya da migration çalıştırmaz.
`managedOrigin` alanına sahip ancak açık bir sahiplik modu olmayan eski bir tahsis,
taşınana kadar güvenli hata vererek kapanır. Bağlanmamış eski bir oluşturulmuş yapılandırma
adından tanımlanamaz; denetlenmiş bir kaynak bağlaması ve uyumlu bir çalışma zamanı gerektirir. Yeni
oluşturucu çalışan düğümleri geriye dönük olarak düzeltmez.

`--keep-infrastructure` ile yapılan bir bakım durdurması da kalıcı bir
koruma politikasını muhafaza eder. İncelenmiş koruma başlatması, sağlama yapmadan veya kurulum ve migration'ları yeniden çalıştırmadan mevcut yerel
kaynakları yeniden kontrol eder. Düz başlatmalar
ve otomatik başlatma bu politikayı atlayamaz. Tutulan sürümü sürdürürken
[korunmuş başlatma incelemesini](./cli.md#restart-with-preserved-infrastructure) izleyin; ayrı olarak incelenen mutabakatı
yalnızca bu değişiklikler amaçlandığında seçin.

## Hazır olma durumu zorunlu servis kurulumunu da içerir {#readiness-includes-required-service-setup}

Çalışan bir konteyner, başarılı bir yerel sağlık yoklaması ve tamamlanmış servis kurulumu
ayrı olgulardır. Omnitron her üçünü de saklar. `postProvision` içeren bir ön ayar,
altyapı hazır hale gelmeden önce başarıyla tamamlanmalıdır. PostgreSQL veritabanı
oluşturma ile gerekli eklentiler ve anonim erişim devre dışı bırakılarak MinIO bucket oluşturma
zorunlu kurulumdur. Kısmi başarı yığının hazır olarak bildirilmesine izin vermez;
tanılama başarısız olan bildirimi belirler.

Kurulum durumunu ve nedenini görmek için `omnitron infra status --stack <project>/<stack>` veya `omnitron stack status
<project> <stack>` komutlarını kullanın. Console aynı kanıtı
Containers ve stack infrastructure altında gösterir. Docker sağlık sütunu yerel
yoklama sonucu olarak kalır; başarısız bir kurulumun yanında `healthy` diyebilir. `pending` kurulumun
henüz tamamlanmadığı anlamına gelir, `ready` gözlemlenen konteyner nesli için tamamlanmayı doğrular
ve `failed` nedenini içerir. Eksik bir kurulum gözlemi **doğrulanmamıştır**;
eski bir daemon veya yalnızca yerel bir listeleme kurulumun başarılı olduğunu kanıtlayamaz. Yerel
daemon kullanılamadığında, kapsamı belirtilmemiş `infra status` yalnızca yerel verileri etiketler.

`--stack` olmadan envanter bu makineyi kapsar. `--stack example/dev` ile
denetleyici genel projeyi ve yığını çözümler, ardından kayıtlı sahiplik etiketlerine göre
yerel konteynerleri seçer. Uzak veya küme yığını için yanıt
düğümlerinden gelir. Sıfır servis bildiren bir düğüm,
envanterini bildirmeyen bir düğümden ayrı olarak tanımlanır. Eksik düğüm başına kapsam
sıfır olmayan bir çıkış kodu döndürür ve yanıt veren düğümlerden gelen satırları korur. Denetleyici
istenen yığını çözümleyemezse komut hatayı bildirir.

Başarısız kurulum, yerel sağlık izin verdiği sürece sınırlı geri çekilme ile yeniden denenir. Bu işlem
aksi halde sağlıklı olan bir konteyneri yeniden başlatmaz. Yeni konteyner kimliği, yeniden başlatma
zamanı veya değişen kurulum bildirimleri önceki onayı geçersiz kılar. Backend
devri gözlemleri korur; yerel yoklama başarısız olmuş bir kurulumu silemez. Daha eski
bir backend, geri alma sonrasında bu yeni kurulum tanılamalarını zorunlu kılmaz.

Özel ön ayar kancaları idempotent olmalı ve herhangi bir zorunlu adım hatasında hata fırlatmalıdır.
PostgreSQL eklentileri seçilen imajda mevcut olmalıdır. MinIO kurulumu yeniden denemeleri, daha eski bir yapılandırma tarafından oluşturulan bir bucket için bile
`anonymous=none` ayarını geri yükler. Kurulum hataları
Titan tanılamalarını kullanır ve metni sınırlamadan önce bilinen servis kimlik bilgilerini sansürler.
Bir altyapı hazırlık sonucu uygulama şeması migration'larını,
harici servisleri veya uçtan uca uygulama sağlığını doğrulamaz; bunların ayrı kontrolleri vardır.

Yerel regresyon kontrolü `node test/runtime/preset-readiness.mjs dist` (derlendikten sonra
`apps/omnitron` içinden), önbelleğe alınmış PostgreSQL ve MinIO ön ayar imajlarını gerektirir.
Yalnızca ağı veya yayınlanmış portları olmayan, sınırlı
CPU/bellek ve bellek destekli veriye sahip özel konteynerler oluşturur ve ardından tam olarak o konteynerleri kaldırır.

## Ekosistem katmanı — `InfrastructureConfig` {#ecosystem-layer--infrastructureconfig}

```typescript
// omnitron.config.ts
export default defineEcosystem({
  // ...
  infrastructure: {
    services: {
      db:      { preset: 'postgres', config: { databases: { main: {}, ledger: {} } } },
      cache:   { preset: 'redis' },
      storage: { preset: 'minio', config: { buckets: ['uploads'] } },
      gateway: { preset: 'openresty', config: { configDir: './infra/nginx' } },
    },
  },
});
```

Girdi başına iki biçim desteklenir:

- **Ön ayar kısaltması** — `{ preset: 'postgres', config?: {...} }`.
  Ön ayar kayıt defteri tam bir `IServiceRequirement` yapısına genişler.
- **Tam gereksinim** — özel servisler için doğrudan
  `IServiceRequirement` nesnesi.

### Yerleşik ön ayarlar {#built-in-presets}

| Ön ayar | Tür | Varsayılan portlar | Notlar |
| ------- | --- | ------------------ | ------ |
| `postgres` | veritabanı | `5432` | Yapılandırılabilir eklentiler, veritabanları, sürüm |
| `redis` | önbellek | `6379` | Yapılandırılabilir maxmemory politikası |
| `minio` | depolama | `9000` (API), `9001` (konsol) | Bucket'lar, kota, genel/özel |
| `openresty` | ağ geçidi | `8080` | `configDir` bağlar, hot-reload destekli Lua |
| `tor` | daemon | yapılandırılabilir | Hidden service desteği |

Ön ayarlar sürümlüdür: omnitron sürümünü yükseltmek
ön ayar varsayılanlarını değiştirebilir, ancak her proje kendi ekosistem yapılandırmasını sabitler.

### Eski yapı {#legacy-shape}

```typescript
infrastructure: {
  postgres:   { ... },
  redis:      { ... },
  minio:      { ... },
  gateway:    { ... },
  tor:        { ... },
  containers: { my-service: { ... } },
}
```

Geriye dönük uyumluluk için hâlâ çalışır, ancak bundan sonra
birleşik `services: { ... }` eşlemesi kanonik biçimdir.

## Uygulama katmanı — `OmnitronAppConfig` {#app-layer--omnitronappconfig}

Her uygulamanın `config/default.json` dosyasında:

```json
{
  "omnitron": {
    "database": true,
    "redis":    true,
    "s3":       { "bucket": "uploads", "quota": "10gb" },
    "services": {
      "discovery":     true,
      "notifications": true
    },
    "infrastructure": {
      "search": {
        "type": "daemon",
        "ports": { "http": 9200 },
        "env":   { "SEARCH_URL": "http://${host}:${port:http}" },
        "docker": { "image": "elasticsearch:8.11.0" }
      }
    }
  }
}
```

Çözümleyici bunu ekosistem düzeyindeki bildirimle birleştirir
ve uygulama başına ortam değişkeni enjeksiyonunu üretir.

### Kısaltma boolean değerleri {#shorthand-booleans}

| Bildirim | Etki |
| -------- | ---- |
| `"database": true` | Paylaşılan Postgres içinde bu uygulama için otomatik bir veritabanı oluşturur; `DATABASE_URL` enjekte eder |
| `"database": { "dialect": "mysql" }` | Lehçe ipucu (ön ayar mimarisi alternatifleri destekler; bugün yalnızca `postgres` yerleşik olarak sunulmaktadır) |
| `"redis": true` | Paylaşılan Redis konteynerinde otomatik olarak bir Redis DB indeksi atar; `REDIS_URL` enjekte eder |
| `"s3": true` | Paylaşılan MinIO üzerinde varsayılan bucket (`image` / `docker.image` ile sabitlenmedikçe birlikte gelen MinIO Dockerfile'dan derlenir) |
| `"s3": { "bucket": "X", "quota": "10gb" }` | Kotalı adlandırılmış bucket |

`database.dedicated` ve `redis.dedicated`, gelecekteki uyumluluk için TypeScript arayüzünde mevcuttur ancak çözümleyici tarafından **okunmaz** — bir yığındaki her uygulama tek bir PostgreSQL konteynerini (ayrı veritabanları) ve tek bir Redis konteynerini (ayrı DB indeksleri) paylaşır. Bir uygulama izole bir sunucu gerektirdiğinde ayrı bir yığın veya açık bir `serviceOverrides.external` ana makinesi kullanın.

### Özel altyapı {#custom-infrastructure}

Ön ayarların ötesinde altyapıya ihtiyaç duyan uygulamalar için,
`infrastructure: { <name>: {...} }` altında tam bir `IServiceRequirement` bildirin.

## `IServiceRequirement` — evrensel yapı {#iservicerequirement--the-universal-shape}

```typescript
interface IServiceRequirement {
  description?: string;
  type?: 'database' | 'cache' | 'daemon' | 'gateway' | 'storage' | 'sidecar' | 'tool';

  // Named ports this service exposes
  ports: Record<string, number>;

  // Env vars to inject INTO THE APP (not the service container)
  env: Record<string, string>;

  // Optional health check definition
  healthCheck?: IServiceHealthCheck;

  // Other services this service depends on
  dependsOn?: string[];

  // Secrets injected via ${secret:name} templates
  secrets?: Record<string, string | SecretRef>;

  // Docker provisioning (dev/test)
  docker?: IDockerServiceConfig;

  // Bare-metal provisioning (prod)
  bareMetal?: IBareMetalServiceConfig;

  version?:        string;
  networkMode?:    string;       // 'regtest' | 'testnet' | 'mainnet' | custom
  critical?:       boolean;      // default true; app blocks on this
  startupTimeout?: number;       // default 120 000
}
```

### Ortam değişkeni şablonlama {#env-variable-templating}

`env` değerleri üç şablon yer tutucusunu destekler:

| Şablon | Şuna çözümlenir |
| ------ | --------------- |
| `${host}` | Sağlayıcı tarafından çözümlenen ana makine adı / IP |
| `${port:<name>}` | Adlandırılmış port için çözümlenen port |
| `${secret:<name>}` | Çalışma zamanında şifresi çözülmüş gizli değer |

Örnek:

```json
{
  "infrastructure": {
    "search": {
      "type": "daemon",
      "ports": { "http": 9200 },
      "env": {
        "SEARCH_URL":      "http://${host}:${port:http}",
        "SEARCH_API_KEY":  "${secret:searchApiKey}"
      },
      "docker": { "image": "elasticsearch:8.11.0" }
    }
  }
}
```

Uygulama, başlangıçta birebir `SEARCH_URL=http://localhost:9200` ve
`SEARCH_API_KEY=<decrypted value>` değerlerini alır.

### Ağ modları {#network-modes}

`networkMode`, tek bir bildirimin ortama göre farklı şekilde
sağlama yapmasına olanak tanır:

```json
{
  "ledger-daemon": {
    "type": "daemon",
    "ports": { "rpc": 18443 },
    "env":   { "LEDGER_URL": "http://${host}:${port:rpc}" },
    "docker": {
      "variants": {
        "regtest": { "image": "ledger:latest", "command": ["--regtest"] },
        "testnet": { "image": "ledger:latest", "command": ["--testnet"] },
        "mainnet": { "image": "ledger:latest", "command": ["--mainnet"] }
      }
    }
  }
}
```

`networkMode` değerini yığın düzeyinde veya ortam değişkeni aracılığıyla ayarlayın;
çözümleyici eşleşen varyantı seçer.

## Sağlama akışı {#provisioning-flow}

```mermaid
sequenceDiagram
  participant A as App declaration
  participant E as Ecosystem config
  participant R as Resolver
  participant CR as Container runtime
  participant SR as Server registry
  participant G as Infrastructure gate
  participant App as App process

  A->>R: merge app + ecosystem declarations
  E->>R: stack-level overrides
  R->>R: pick provider per service (docker vs bare-metal)
  alt provider = docker
    R->>CR: provision container
    CR->>CR: pull image, create network, start container
    CR-->>R: ContainerState
  else provider = bare-metal
    R->>SR: connect to declared server
    SR-->>R: connection info
  end
  R->>R: build env map (resolve ${host} / ${port:name} / ${secret:name})
  R->>G: signal service ready
  G->>App: release start gate
  App->>App: receives env, connects to infrastructure
```

**Altyapı kapısı** (`infrastructure-gate.ts`), `critical: true` olan her servis
sağlıklı olana kadar uygulama başlangıcını engeller. Kritik olmayan
servisler en iyi çaba ile çalıştırılır.

## Yığın düzeyinde geçersiz kılmalar {#stack-level-overrides}

```typescript
stacks: {
  dev: {
    type: 'local',
    serviceOverrides: {
      // All apps using 'search' connect to a dev cluster:
      search: { external: { host: '10.0.1.5', ports: { http: 9200 } } },
    },
  },
  prod: {
    type: 'cluster',
    serviceOverrides: {
      // Use specific image in prod:
      search: { docker: { image: 'elasticsearch:8.11.0-secured' } },
    },
  },
}
```

`IServiceOverride` yapısı:

- `external: { host, ports }` — sağlamayı devre dışı bırakır, mevcut
  bir sunucuya işaret eder.
- `docker: { ... }` — Docker yapılandırmasını geçersiz kılar.
- `bareMetal: { ... }` — bare-metal yapılandırmasını geçersiz kılar.
- `disabled: true` — bu yığın için bu servisi tamamen atlar.

Geçersiz kılmalar ayrıca `<appName>/<serviceName>` anahtarları kullanılarak
uygulama kapsamlı da olabilir:

```typescript
serviceOverrides: {
  // Only the analytics app's search uses a custom image:
  'analytics/search': { docker: { image: 'opensearch:2.x' } },
}
```

## Docker sağlayıcısı {#docker-provider}

Docker, `dev` / `test` yığınları için varsayılandır. Sağlayıcı:

1. İmajı çeker (yerelde yoksa).
2. Eksikse konteyner ağını oluşturur.
3. Konteyneri bildirilen portlar / birimler / ortam değişkenleriyle başlatır.
4. Sağlıklı olana (veya `startupTimeout` dolana) kadar Docker sağlık denetimini yoklar.
5. Çözümleyiciye `ContainerState` bildirir.

Konteyner yaşam döngüsü uzlaştırılır — sağlayıcı, bildirilen servislerin çalışan konteynerlerle eşleştiğini periyodik olarak doğrular. Sapan konteynerler yeniden başlatılır; sahipsiz kalanlar kaldırılır.

### `IDockerServiceConfig` {#idockerserviceconfig}

```typescript
interface IDockerServiceConfig {
  image?:        string;                              // required unless `build` given
  build?:        { context: string; dockerfile?: string; args?: Record<string,string>; tag?: string };
  portMappings?: Record<string, number>;              // host-port overrides, keyed by port name
  bindHost?:     string;                              // default '127.0.0.1'
  environment?:  Record<string, string>;              // env for the SERVICE container
  volumes?:      Record<string, string | IVolumeMount>; // name → mount path | full spec
  command?:      string[];
  entrypoint?:   string[];
  user?:         string;
  healthCheck?:  ContainerHealthCheck;
  resources?:    ResourceLimits;
  restart?:      string;                              // default 'unless-stopped'
  shmSize?:      string;
  network?:      string | IDockerNetworkConfig;
  extraHosts?:   string[];                            // e.g. 'host.docker.internal:host-gateway'
  labels?:       Record<string, string>;
  variants?:     Record<string, Partial<IDockerServiceConfig>>;   // for networkMode
}
```

`volumes` alanının bir dizi değil bir **eşlem** (`name → path | spec`) olduğuna ve konteyner ortam değişkenlerinin `env` değil `environment` olarak adlandırıldığına dikkat edin. `privileged` / `capabilities` alanı yoktur.

### Konteyner kaynak sınırları {#container-resource-limits}

`docker.resources`, aynı tahsis edici üzerinden servis konteynerlerine ve Docker uygulamalarına uygulanır:

```typescript
resources: {
  memory: '512m',
  memoryReservation: '256m',
  cpus: 0.5,
  shmSize: '64m',
}
```

Bellek boyutları Docker'ın ikili birimlerini kullanır. Pozitif bir RAM sınırı veya rezervasyonu en az 6 MiB olmalıdır; bir rezervasyon sıfır olmayan kesin sınırı aşamaz. Rezervasyon kesin bir üst sınır değil, esnek bir hedeftir. Sıfır bellek veya CPU değeri o sınırı kaldırır; takas (swap) alanını yapılandırmaz. CPU değerleri sonlu, negatif olmayan ve nano CPU cinsinden tam olarak temsil edilebilir olmalıdır. Sıfır paylaşımlı bellek boyutu Docker'ın varsayılanını seçer. Üst düzey `docker.shmSize`, mevcut olduğunda `docker.resources.shmSize` değerini geçersiz kılar.

Doğrulama; ağlar, birimler veya konteynerler oluşturulmadan önce çalışır. Oluşturma sonrasında Omnitron, CPU kotası geçersiz kılmaları da dahil olmak üzere gerçek Docker `HostConfig` yapılandırmasını denetler; yalnızca istenen belirtim etiketi, sınırların uygulandığının kanıtı değildir. Aynı gözlem, altyapı uzlaştırmasına ve devir benimsenmesine de katılır.

**Mevcut dağıtımlar:** önceki sürümler, kaynak bildirimlerini Docker'a iletmeden tutabiliyordu. Uzlaştırma artık durum bilgili (stateful) servisler de dahil olmak üzere bu konteynerleri yeniden oluşturulması gerekiyor şeklinde bildirir. Bir bakım penceresinden önce planı, adlandırılmış birimleri, imaj sabitlemelerini ve gerçek sınırları inceleyin. Bir arka uç devri, uyumsuz altyapıyı sessizce kabul etmek yerine reddetmelidir; yeniden oluşturma gerektiğinde yeni konteyner kimlikleri beklenir. Mevcut adlandırılmış birimler yeniden kullanılır, ancak konteyner değişimi servisi kesintiye uğratır.

### `IVolumeMount` {#ivolumemount}

```typescript
interface IVolumeMount {
  source:    string;     // host path (bind mount) or named volume
  target:    string;     // path inside the container
  readonly?: boolean;
}
```

Adlandırılmış birimler talep üzerine oluşturulur ve konteyner yeniden başlatmalarında korunur. Bağlama (bind) noktaları ana makine yollarından olduğu gibi okur.

## Bare-metal sağlayıcısı {#bare-metal-provider}

`prod` yığınları için (veya Docker istemediğiniz her yerde) bare-metal sağlama ipuçları bildirin. Bunlar Omnitron'a hedef ana makinede servisi nasıl kuracağını / bulacağını / doğrulayacağını söyler:

```typescript
{
  type: 'database',
  ports: { tcp: 5432 },
  env: { DATABASE_URL: 'postgres://${secret:db_user}:${secret:db_pass}@${host}:${port:tcp}/main' },
  bareMetal: {
    systemdUnit:     'postgresql',
    dataDir:         '/var/lib/postgresql/data',
    validateCommand: 'pg_isready',
  },
  secrets: {
    db_user: { secret: 'db_user' },
    db_pass: { secret: 'db_pass' },
  },
}
```

Yönetmediğiniz bir harici ana makine için `external: { host, ports }` içeren bir yığın `serviceOverride` tanımını tercih edin (aşağıya bakın) — bu, sağlamayı devre dışı bırakır ve yalnızca bağlantıyı kurar.

### `IBareMetalServiceConfig` {#ibaremetalserviceconfig}

```typescript
interface IBareMetalServiceConfig {
  apt?:             { latest: string[]; repository?: string };
  binaryRelease?: {
    name:        string;
    version:     string;
    executables: string[];
    archives:    Record<string, { url: string; sha256: string; directory?: string }>;
  };
  installCommand?:  string;   // install the service executable
  systemdUnit?:     string;   // systemd service name
  configFile?:      string;   // config path on the target machine
  configTemplate?:  string;   // template (uses ${...} syntax)
  dataDir?:         string;   // data dir; omnitron ensures it exists
  user?:            string;   // user to run the service as
  bindAddress?:     string;   // bind address for remote/cluster stacks
  validateCommand?: string;   // check whether the service is installed
  variants?:        Record<string, Partial<IBareMetalServiceConfig>>; // per networkMode
}
```

Burada bir servis keşfi katmanı yoktur (`consul` / `k8s` sağlayıcısı yoktur) — bare-metal yapılandırması kurulumu + disk üzerindeki düzeni tanımlar. Canlı harici uç noktalar `serviceOverrides.external` aracılığıyla bağlanır.

### Ana makine paketlerini izleme {#tracking-host-packages}

Ana makine bağımlılıklarını onları tüketen bare-metal varyantının altında bildirin. Örneğin, sistem Tor vekil sunucusunu kullanan bir servis, ana makine dağıtımı için kararlı sürümü izleyebilir.

```json
{
  "apt": {
    "latest": ["tor", "tor-geoipdb"],
    "repository": "https://deb.torproject.org/torproject.org"
  }
}
```

İsteğe bağlı HTTPS deposu kendi `<VERSION_CODENAME>/main` ikili kanalını seçer. Bunu düğüm üzerinde kapsamı belirlenmiş bir `Signed-By` anahtarıyla yapılandırın. Depo olmadan, ana makinenin APT politikası adayı seçer. `Requires=tor@default.service` gibi bir systemd bağımlılığı servisleri sıralar ve paket sürüm kısıtlaması taşımaz.

`omnitron infra inspect <project>/<stack>` yerel dizinleri okur ve kurulu ile aday sürümleri, paket tutmalarını (holds) ve kaynak uyuşmazlıklarını raporlar. Yöneticiler aynı kanıtları Console'da **Stacks → Diagnose → Inspect hosts** altında okuyabilir. Yığın sağlaması, sürümleri çözümlemeden önce ayrıcalıksız, özel bir `0700` APT durum dizinindeki paket listelerini yeniler. Önizleme tüm yeni geçişli bağımlılıkları listeler. Sağlama seçimi tekrar denetler ve kaldırmaları, sürüm düşürmeleri, diğer kurulu paketlerdeki değişiklikleri veya değişmiş bir bağımlılık kümesini reddeder. Paket bakımcı betikleri servisleri yeniden başlatabileceğinden canlı bir yükseltmeyi bir bakım penceresinde inceleyin. Paket denetimleri inceleme ve sağlama sırasında çalışır. Dağıtımlar arasında güncellemelere ihtiyaç duyduğunuzda ana makinede zamanlanmış yama bakımı yapılandırın.

Dağıtım paketleri yerine doğrulanmış arşivler olarak gönderilen bare-metal servisler için `binaryRelease` (`name`, `version`, `executables` ve `url`, `sha256` ile isteğe bağlı `directory` içeren mimari başına `archives[arch]`) bildirin. Sağlama, ana makinenin Python 3.9+ doğrulayıcısını kullanarak arşiv özetini doğrular ve çalıştırılabilir dosyaları `/opt/omnitron/binaries/<name>/<version>` altına çıkarır.

Docker `tor` ön ayarının ayrı bir paket yaşam döngüsü vardır. Alpine 3.24 giriş noktası, konteynerde zaten kurulu bir paket olduğunda bile başlangıçta Tor'u kararlı daldan çözümler. Çalışan işlemler yeniden başlatılana kadar mevcut ikili dosyalarını korur. Sistem vekil sunucusunu ve onion ağ geçidini bağımsız olarak inceleyin.

## Konteyner durumu {#container-state}

`OmnitronInfra` RPC servisi şunları sunar:

```typescript
interface ContainerState {
  name:        string;
  image:       string;
  status:      'not_found' | 'created' | 'running' | 'paused' | 'restarting' | 'exited' | 'dead';
  containerId?: string;
  ports?:      Record<string, number>;
  health?:     'healthy' | 'unhealthy' | 'starting' | 'none';
  healthCheck?: { completedAt: string; exitCode: number };
  startedAt?:  string;
  error?:      string;
}

interface InfrastructureState {
  services:        Record<string, ContainerState>;
  ready:           boolean;
  lastReconciled?: string;
}
```

`omnitron infra status` / `omnitron infra ps` bunu yazdırır.

Sağlık durumu yalnızca konteyner `running` iken güncel bir Docker yoklamasıdır. Durdurulmuş, duraklatılmış veya yeniden başlatılmakta olan bir konteyner kendi yaşam döngüsü durumunu ve `health: none` değerini bildirir; Docker'ın önceki çalıştırmadan kaydettiği yoklama güncel bir karar olarak yeniden kullanılmaz. `startedAt` ve `healthCheck` (`{ completedAt, exitCode }`), `IStackInfraStatus['services'][name]` üzerinde yalnızca konteyner `running` olduğunda, `exitCode` güvenli bir tam sayı olduğunda ve nanosaniye duyarlıklı karşılaştırma `completedAt >= startedAt` koşulunu doğruladığında doldurulur — aynı milisaniye içinde bile olsa daha önceki bir konteyner oluşumuna ait yoklamalar atılır. `healthCheck`, tamamlanan son yerel yoklama için tanılama meta verisidir (toplu `health` değerinden farklıdır ve daha yeni bir yoklama tamamlanmadığı sürece yoklamalar boyunca tekrarlanabilir). Çıkış hataları, OOM sonlandırmaları ve nedenleri `error` alanında erişilebilir kalır. Aynı okuma CLI, Console ve topolojiyi besler.

## Uzlaştırma döngüsü {#reconcile-loop}

Arka plan servisinin içinde periyodik bir uzlaştırıcı çalışır:

```mermaid
flowchart LR
  T((tick)) --> Read[Read declared services]
  Read --> List[List actual containers]
  List --> Diff[Diff declared vs actual]
  Diff --> Decide{action}
  Decide -- missing --> Create[Create + start]
  Decide -- stopped --> Start[Start it again]
  Decide -- changed-spec --> Recreate[Stop + remove + create]
  Decide -- unhealthy --> Confirm{Fresh failures + elapsed grace?}
  Confirm -- no --> Wait[Keep container and report reason]
  Confirm -- yes --> Delay{Recovery backoff elapsed?}
  Delay -- no --> Wait
  Delay -- yes --> Verify{Same incarnation still failing?}
  Verify -- no --> Wait
  Verify -- yes --> Rebuild[Remove + create under service lock]
  Decide -- restarting --> Yield[Yield to Docker]
  Decide -- ok --> NoOp[Skip]
  Create --> Update[Update state]
  Start --> Update
  Recreate --> Update
  Rebuild --> Update
```

Uzlaştırıcı her 30 saniyede bir ve ayrıca talep üzerine (`omnitron infra up` / `infra down`) çalışır.

### Değişen bildirimleri uygulama {#applying-changed-declarations}

Bir projenin yapılandırmasını yeniden okuduktan sonra, durdurulmuş veya başarısız olmuş yığınını başlatmak güncel altyapı bildirimini yeniden çözümler. Yerel yönetici ve alıcı düğüm bu planı aynı sağlama yolu üzerinden uygular. Mevcut bir gözlemci yeniden kullanılır; ilk bildirimi kalıcı bir önbellek değildir. Halihazırda çalışan bir yığını başlatmak eşgüçlü (idempotent) kalır ve yapılandırma değişikliklerini dağıtmaz.

Değişen bir imaj, ortam değişkeni, bağlama noktası, komut veya yerel sağlık denetimi normal belirtim uzlaştırmasından geçer. Yalnızca etkilenen konteynerler yeniden oluşturulur; değişmeyen servisler yerel kimliklerini korur. Adlandırılmış birimler yerinde kalır. Veritabanı veya kova kurulumunu değiştirmek, konteyner belirtimi değişmemiş olsa bile önceki hazırlık sonucunu geçersiz kılar ve gerekli kurulumun yeniden başarılı olması gerekir. Konteyner değişimi etkilenen servisi kesintiye uğratabilir: değişmiş bir bildirimi uygulamadan önce bu kesintiyi planlayın ve veri/şema uyumluluğunu doğrulayın.

Önceki tanım değiştirilmeden önce adayın tamamı çözümlenir. Önceki sağlık taramaları, yerel uzlaştırma ve uç nokta temizliği önce boşaltılır. Eşzamanlı sağlama, durdurma, sahiplik yenileme veya arka uç devri, aynı yığın için çakışan bir işlemi sessizce onaylayamaz. Başarısız bir yeniden deneme, tanılama ve yeniden deneme için gözlemciyi ve kabul edilen istenen durumu korur. Geçersiz çözümleme önceki tanımı bozulmadan bırakır.

Bir bildirimi kaldırmak gözlemcisini serbest bırakır; o konteyneri veya verilerini **silmez**. Açık kaldırma işlemi, yığına ait kaynaklar için hâlâ olağan gözden geçirilmiş durdurma yolunu gerektirir. Yalnızca izlemeye yönelik sahiplik yenilemesi de ayrı kalır: korunan bir konteynerin belirtimini değiştiremez.

Korunan bir birim işaretçisi (sentinel) ile yerel yeniden yapılandırmayı, eşgüçlü yeniden denemeyi ve gözden geçirilmiş durdurma/başlatmayı sınamak için derlemeden sonra `apps/omnitron` içinden `node test/runtime/stack-infrastructure-reconfiguration.mjs dist receipt.json` komutunu çalıştırın. Test düzeneği önbelleğe alınmış `alpine:3.24` imajından iki yalıtılmış konteyner kullanır, hiçbir port yayımlamaz ve doğrulamadan sonra yalnızca kendi konteynerlerini ve geçici birimini kaldırır.

### Durdurduğunuz bir konteyner geri gelir {#a-container-you-stopped-comes-back}

Operatörlerin ilk karşılaştığı dal budur ve başka bir şeyle karıştırılması kolaydır. **Çalışmayan bir bildirilen servis bir döngü içinde yeniden başlatılır** — durdurduktan en fazla 30 saniye sonra `docker stop` geri alınmış gibi görünür. Arka plan servisi `Service not running — auto-restarting` günlüğünü yazar.

Altyapıya karşı bir kesintiyi yeniden oluşturmayı denemeden önce bilmekte fayda vardır: `docker stop sample-dev-redis` servisi kapalı tutmak yerine yalnızca bir sonraki uzlaştırma döngüsüne kadar sürer. Konteynerin kendi `RestartCount` değeri `0` olarak kalırken — bunu Docker yapmamıştır — `StartedAt` değeri ilerler; bunu bir Docker yeniden başlatma politikasından ayırt etmenin yolu budur. Bir servisi kapalı tutmak için onu `omnitron infra down` ile durdurun (bu, uzlaştırıcının düzelttiği bir sapma değil, bildirilen bir niyettir) veya arka plan servisinin yönetmediği tek kullanımlık bir konteyner çalıştırın.

### Denemeyi ne zaman bırakır {#when-it-stops-trying}

Başarısız bir yeniden başlatma üstel geri çekilmeye (exponential backoff) girer: 30 saniyeden başlar ve 15 dakikalık tavana kadar iki katına çıkar. Çalışan ancak **sağlıksız (unhealthy)** bir konteynerin kurtarılması aynı gecikmeyi kullanır ve yeni konteyneri henüz sağlıklı hale gelmemiş başarılı bir oluşturma da dahil olmak üzere her yeniden oluşturma girişimini sayar. `starting`, bilinmeyen sağlık durumu ve başarılı bir oluşturma çağrısı kurtarmayı sağlamış sayılmaz. Başarısız olmuş zorunlu bir kurulum olmaksızın `healthy` olarak gözlemlenen (veya yerel yoklama bildirmeyen) çalışan bir konteyner gecikmeyi temizler. Geri çekilme arka plan servisinin tanılama günlüğünde görünür kalır.

Sağlıksız durumdan kurtarma aşağıdakilerin tümünü gerektirir:

- Aynı tam konteyner kimliği ve `StartedAt` için farklı tamamlanmış, başarısız Docker yoklamaları; önbelleğe alınmış tek bir sonucu yeniden okumak başka bir başarısızlık olarak sayılmaz.
- O sağlıksız oluşumun ilk geçerli gözleminden bu yana en az 60 saniye geçmiş olması ve süre sınırında veya sonrasında yeni bir başarısızlık görülmesi.
- 60 saniyeden daha eski olmayan, gelecek tarihli veya mevcut konteyner başlangıcından önce tarihlenmemiş bir son yoklama. Eksik veya geçersiz yerel kanıt konteyneri yerinde bırakır ve kurtarmanın neden beklediğini günlüğe yazar.
- Süresi dolmuş bir yeniden deneme gecikmesi ve kaldırmadan hemen önce taze bir yerel inceleme. Kurtarılmış, yeniden başlatılmış veya değiştirilmiş bir konteyner bu kararı iptal eder.

Docker'ın kendi `restarting` durumu yerel yeniden başlatma politikasına bırakılır. Otomatik sağlık kurtarma ve olağan sağlama aynı konteyner başına mutasyon kilidini kullanır ve izleme sahipliği devredilmeden önce her ikisi de boşaltılır. Yalnızca eşleşen Omnitron tahsis etiketlerine sahip tam yerel kimlik kaldırılabilir. Yoklama komut çıktısı `healthCheck` alanından hariç tutulur; meta veri yalnızca tamamlanma zamanını ve çıkış kodunu içerir, böylece komut çıktısı bu tanılama alanı üzerinden sızamaz.

Arka uç devri yerel başarısızlık kanıtlarını ve yeniden deneme gecikmelerini korur. Daha eski bir anlık görüntüyü içe aktarmak yeni bir doğrulama penceresi başlatır: geçmiş yoklama sayımları farklı başarısızlıkları kanıtlayamaz. Daha eski bir arka uca geri dönüş, o sürümün kurtarma politikasını geri yükler; daha yeni güvenlik güvencelerini korumaz.

Docker'ın gerçek yoklama zaman damgalarını ve geçen ek süreyi doğrulamak için derlemeden sonra `apps/omnitron` içinden `node test/runtime/native-health-recovery.mjs dist` komutunu çalıştırın. 0.25 CPU, 32 MiB bellek ile ağ, port veya birim olmadan tek kullanımlık bir konteynerde önbelleğe alınmış `alpine:3.24` imajını kullanır. En az 60 saniye boyunca gerçek başarısızlığı ve kurtarmayı gözlemler, ardından yalnızca kendi konteynerini kaldırır.

## Hayalet uç nokta temizleyicisi {#phantom-endpoint-janitor}

Çöken veya kaldırılan uygulamalar, durum deposunda (state store) bayat ortam değişkeni (env) enjeksiyonları bırakır. Hayalet temizleyici bunları süpürür:

- Yalnızca kaldırılmış uygulamalar tarafından başvurulan uç noktalar → hayalet (phantom) olarak işaretlenir.
- Saklama penceresinden (retention window) daha eski hayalet uç noktalar durum deposundan silinir.
- Altta yatan Docker konteynerleri açıkça talep edilmedikçe kaldırılmaz (operatör verileri tutmak isteyebilir).

## Altyapıda gizli veriler {#secrets-in-infrastructure}

Servis başına `secrets` aracılığıyla tanımlanır:

```json
{
  "secrets": {
    "db_password": { "secret": "production_db_password" },
    "api_key":     { "secret": "search_api_key" }
  },
  "env": {
    "DB_PASS": "${secret:db_password}",
    "API_KEY": "${secret:api_key}"
  }
}
```

`:` öncesindeki dize şablonlarda kullanılan mantıksal addır; `{ secret: 'X' }` ise arka plan servisinin (daemon) şifrelenmiş gizli veri deposundaki (`omnitron secret set X ...`) bir anahtara başvurur. Gizli veriler **enjeksiyon zamanında** çözümlenir — diske asla yazılmaz.

## Servis başına sağlık kontrolleri {#health-checks-per-service}

Sağlık kontrolü, iç içe geçmiş yoklama (probe) blokları kümesi değil, ayrıştırılmış (discriminated) tek bir `{ type, target }` çiftidir:

```typescript
interface IServiceHealthCheck {
  type:    'http' | 'tcp' | 'command' | 'jsonrpc';
  target:  string;        // http: URL path · tcp: port name · command: shell cmd · jsonrpc: method
  interval?:    string;   // default '30s'
  timeout?:     string;   // default '10s'
  retries?:     number;   // default 5
  startPeriod?: string;   // grace before first check; default '30s'
  jsonrpc?: {
    port: string;
    method: string;
    path?: string;
    auth?: { user: string; password: string };
    boundedProbe?: boolean;          // opt-in: exec curl budgeted inside Docker timeout
    requireResult?: boolean;         // requires boundedProbe + curl 8.4+ + jq
    probeNetrcFile?: string;         // absolute container path to read-only localhost netrc
    probeNetrcAuth?: 'basic' | 'digest';
  };
}
```

```json
{ "healthCheck": { "type": "command", "target": "pg_isready -U postgres", "interval": "5s", "retries": 10 } }
{ "healthCheck": { "type": "tcp",  "target": "tcp" } }
{ "healthCheck": { "type": "http", "target": "/healthz", "timeout": "10s" } }
```

Dört yoklama türü — `http`, `tcp`, `command` ve `jsonrpc` (JSON-RPC 2.0 arka plan servisleri ve RPC düğümleri için). Altyapı kapısı (infrastructure gate), bağımlı uygulamalar için başlatma kapısını ne zaman açacağına karar vermek üzere bunları kullanır.

### Sınırlandırılmış JSON-RPC yoklamaları ve özel yoklama hesapları {#bounded-jsonrpc-probes}

JSON-RPC sağlık kontrolleri, `boundedProbe: true` seçeneğini etkinleştirmediğiniz sürece mevcut `CMD-SHELL` komutunu ve `containerSpecHash` değerini korur (açıkça belirtilen bir `docker.healthCheck` her zaman önceliklidir). `boundedProbe` değerini değiştirmek değişmez (immutable) Docker sağlık kontrolünü değiştirir ve her iki yönde de gözden geçirilmiş konteyner değişimi gerektirir (`--infrastructure preserve` spesifikasyon uyuşmazlıklarını reddeder):

- **Bütçelenmiş zaman aşımları ve güvenli `curl` bayrakları:** Dış Docker `timeout >= 2ms` gerektirir (varsayılan `'10s'`). Omnitron toplam aktarım süresini Docker zaman aşımının %80'i, bağlantı zaman aşımını ise bunun yarısı ve en fazla `2s` olacak şekilde bütçeler (min `1ms`; örn. `10s` → `2s` bağlantı, `8s` `--max-time`) ve `curl -q -sf --globoff --noproxy '*'` komutunu çalıştırır (`.curlrc`, proxy'ler ve URL globbing devre dışı bırakılır). `requireResult` olmadan dış kabuğu `exec curl ... --output /dev/null` ile değiştirir.
- **Katı JSON-RPC 2.0 doğrulaması (`requireResult: true`):** Konteyner içinde `boundedProbe: true`, `curl` 8.4+ ve `jq` gerektirir. Yanıt boyutunu `--max-filesize 65536` (64 KiB) ile sınırlar ve curl çıkış kodunun `0`, HTTP durumunun `200` ve tek bir JSON-RPC 2.0 nesnesinin (`jsonrpc == "2.0"`, `id == "health"`, `error` alanı yok, `has("result")`, `.result != null` — `false` ve `0` geçerlidir — ve sonlu sayılar) mevcut olduğunu doğrular. `jq` eksikliği yoklamanın başarısız olmasına yol açar; gövde ve ayrıştırma hataları yoklama çıktısının sızmaması için atılır.
- **Kasadan sağlanan yoklama kimlik bilgileri (`probeNetrcFile` / `probeNetrcAuth`):** Kimlik bilgilerini [`omnitron secret sync-probe-netrc <name> --key <key>`](./cli.md#secrets-encrypted-at-rest) ile sağlayın veya döndürün; bu komut `$OMNITRON_HOME/probe-netrc/<name>/health.netrc` dosyasını (`0700` dizini içinde `0600` izinleriyle) yazar. `docker.volumes` içinde **üst dizini** salt okunur olarak bağlayın (`readonly: true`; asla atomik döndürmeler sırasında eski inode'u sabitleyen doğrudan dosya bağlaması kullanmayın), ardından `probeNetrcFile: "<mountTarget>/health.netrc"`, `probeNetrcAuth: "basic" | "digest"`, `boundedProbe: true` ayarlarını yapın ve satır içi `auth` alanını çıkarın. Çerez (cookie) ile kimlik doğrulaması yapan arka plan servisleri özel bir `command` veya `docker.healthCheck` gerektirir.

## API ağ geçidi entegrasyonu {#api-gateway-integration}

`gateway` yapılandırıldığında (ön tanımlı veya özel), Omnitron `configDir` dizininizden ve otomatik oluşturulan upstream haritalarından bir OpenResty yapılandırması üretir. Bunu `gateway-generator.ts` yapar.

```mermaid
flowchart LR
  Apps[Per-app HTTP ports]
  Apps --> Upstream[Generated upstream map]
  ConfigDir[Operator-written nginx config<br/>references upstreams by name]
  Upstream --> Mount[Mount into OpenResty container]
  ConfigDir --> Mount
  Mount --> Gateway[OpenResty / Lua]
  Gateway --> Browser
```

Bu, uygulama sürecinizin port değiştirebilmesi ve operatör tarafından yazılan nginx yapılandırmasının değişmemesi anlamına gelir — oluşturulan upstream haritası her zaman geçerli konumu gösterir. Yerel Unix alan adı soketlerine (Unix domain sockets) yönlendirme yaparken `GATEWAY_UPSTREAM_TRANSPORT=unix` ayarlayın; Omnitron yalnızca TCP upstream'leri gerektirdiğinde koşullu ana makine TCP güvenlik duvarı kurallarını açar.

## Ana makine sahipliğinde genel ingress {#host-owned-public-ingress}

Çok kiracılı (multi-tenant) üretim Linux ana makinelerinde `OmnitronInfra`, uygulama yığınlarından ve arka plan servisi yeniden başlatmalarından bağımsız olarak tek bir genel OpenResty konteynerinin sahibidir. Özel `omnitron.host-ingress.*` etiketleri taşır ve yığın kapatmalarının veya sıradan `infra down` komutlarının onu asla seçmemesi için `omnitron.managed`, proje ve yığın etiketlerini kasıtlı olarak içermez. Durum ve özel değişmez sertifika anlık görüntüleri `~/.omnitron/host-ingress` içinde bulunur (kısıtlayıcı izinlerle yedekleyin); yayınlama işlemi `@sha256:...` özetiyle (digest) sabitlenmiş bir imaja karşı `--pull never`, bir Linux `flock` kilidi ve sınırlandırılmış konteyner limitleri (`1` worker, `1` CPU, `256 MiB` RAM, `64` PID, `64 MiB` tmpfs) kullanır.

Ana makineyi bir kez yapılandırın (yapılandırmadan sonra ayarlar değişmezdir; kontrol dinleyicisi yalnızca `127.0.0.1` adresine bağlanır):

```bash
omnitron --json infra ingress configure host.json
```

`host.json` dosyası `image` (`openresty/openresty@sha256:...`), `httpPort`, `httpsPort`, `controlPort`, `certificateRoot` ve `proxyPolicy` (`{ "mode": "cloudflare-only", "trustedCidrs": [...], "allowLoopbackProbes": false }` veya `{ "mode": "direct", "trustedCidrs": [] }`) alanlarını belirtir. Bilinmeyen HTTP ana makineleri ve bilinmeyen TLS SNI değerleri reddedilir.

Uygulamalar, tam `(project, stack, app)` sahip demeti (tuple) ile anahtarlanan compare-and-swap nesilleri (generations) üzerinden rotalar yayınlar (`expectedGeneration: null` yalnızca ilk yayınlamada kullanılır; upstream'ler sabit `127.0.0.1` veya `::1` ile kısıtlıdır; `maxBodyBytes` varsayılan olarak `16 MiB` değerindedir ve `1–128 MiB` sınırlarına sahiptir):

| Komut | Etki |
| ----- | ---- |
| `omnitron --json infra ingress status` | Salt okunur durum: `generation`, `observedGeneration`, `applications`, `ownerRevisions`, `recoveryPending` |
| `omnitron --json infra ingress check <manifest>` | Salt okunur kabul kontrolü (sahiplik, ayrılmış portlar, şema, sertifika SAN/anahtar eşleşmesi; `nativeConfigValidated: false` bildirir) |
| `omnitron --json infra ingress validate <manifest>` | `current` bağlantısını değiştirmeden değişmez hazırlama (staging) + gerçek `nginx -t` (`nativeConfigValidated: true`, `ownerRevision` döndürür) |
| `omnitron --json infra ingress apply <manifest>` | Atomik sembolik bağ yayınlama + geri döngü (loopback) nesil onayı (`preparedOwnerRevision` ve ilk eski `takeover` destekler) |
| `omnitron --json infra ingress remove <manifest>` | Diğer kiracıları koruyarak bir `(project, stack, app)` sahibini kaldır |
| `omnitron --json infra ingress restore <manifest>` | Diğer kiracıları etkilemeden bir sahibi `expectedGeneration` + `expectedOwnerRevision` koruması altında `fromGeneration` nesline geri al |
| `omnitron --json infra ingress rollback-takeover <manifest>` | İkinci bir kiracı katılmadan önce ilk sıra-1 eski kaynak devrini (takeover) geri al |
| `omnitron --json infra ingress recover` | Bir çökmeden sonra kesintiye uğramış bir yayınlama veya devir günlüğünü tamamla ya da geri al |

Bir dağıtım sırasında diğer kiracıları rahatsız etmeden tek bir kiracıyı bakım moduna almak için alan adlarını, TLS ve `reservedPorts` ayarlarını koruyun ve konumlarını `[{ "path": "/", "deny": 503 }]` ile değiştirin (`503`, `Retry-After: 60`, `Cache-Control: no-store` döndürür). Uygulama sahipliğindeki bir host-network kaynağından ilk geçiş için ilk `validate`/`apply` adımında bir `takeover` tanımlayıcısı (`containerId`, `containerName`, `expectedLabels` ve sabitlenmiş yaprak DER `certificateSha256` yoklaması) sağlayın; `stack start --infrastructure preserve --dry-run` doğrulanmış önceki örneği `retainedIngress` altında izler. Bkz. [HOST-INGRESS.md](https://github.com/omnitron-dev/omni/blob/v0.4.43/apps/omnitron/HOST-INGRESS.md).

## Korunan altyapı bağlamaları {#retained-infrastructure-bindings}

Bir yığını eski ana makine sahipliğindeki altyapıdan (`postgres`, `minio`, `nominatim`) geçirirken `OmnitronRetainedBindings` (`omnitron retained-bindings`), iki taraflı Ed25519 + X25519 ECDH-ES/A256GCM mühürlemesi kullanan açık bir emanetçi (custodian) protokolü olarak yerel Unix soketi üzerinden çalışır:

| Komut | Etki |
| ----- | ---- |
| `omnitron retained-bindings identity` | İki taraflı mühürleme için emanetçi açık anahtar kimliğini yazdır |
| `omnitron retained-bindings approve <ticket> --expect <sha> --declaration <file> [--comparison <file>] [--options <file>]` | İncelenen eski bağlama biletini tam bildirim özetine (digest) karşı onayla |
| `omnitron retained-bindings apply <id> --expect <sha> (--source-approval <file> \| --capsule <file>) --out <new-file>` | Onaylanmış bir bağlama kapsülünü yeni bir çıktı dosyasına mühürle veya uygula |
| `omnitron retained-bindings revoke <id> --expect <sha>` | Önceden onaylanmış bir bağlama biletini iptal et |

## CLI yüzeyi {#cli-surface}

| Komut | Etki |
| ----- | ---- |
| `omnitron infra up` | Tüm altyapıyı sağla |
| `omnitron infra down` | Sahip olunan bağımsız konteynerleri gözlemlenen Docker kimliklerine göre durdur ve kaldır. Birimleri (volumes) korunur. Eski `--volumes` bayrağı hata döndürür. |
| `omnitron infra status [--stack <project>/<stack>]` (`ps`) | Yerel ana makine envanteri veya seçilen yığının gözlemlenen konteynerleri ve kurulumu |
| `omnitron infra logs [service] [-f] [-n N]` | Konteyner günlüklerini canlı izle |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Yerel yığının PostgreSQL kabuğunu aç veya bir kez SQL çalıştır. Komut istemci çıkış durumunu döndürür. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Yerel yığının Redis kabuğunu aç veya seçilen veritabanında bir Redis komutu çalıştır. |
| `omnitron infra migrate [app] [--dry-run]` | Çalışma alanı paketi geçiş (migration) betiklerini bağımlılık sırasına göre çözümle ve çalıştır. Paketleri incelemek için `--dry-run` kullanın. |
| `omnitron infra reset --yes` | Sahip olunan bağımsız konteynerleri yeniden oluştur ve mevcut birimlerini yeniden kullan. |

Tek bir ana makinede birden fazla yığın aynı servise sahip olduğunda, sahip yığını açıkça seçin. CLI, proje ve yığın etiketlerini eşleştirir ve incelenen konteyneri kimliğine (ID) göre açar. Kapsamlı uygulama veritabanının eksik olması komutu hatayla sonlandırır. Uzak bir yığın için kendi düğümünde bir terminal açın ve komutu orada çalıştırın.

```bash
omnitron infra psql payments --stack sample/dev -c 'SELECT current_database()'
omnitron infra redis-cli --stack sample/dev --db 3 XLEN orders
```

→ Tam başvuru: [CLI / Altyapı](./cli.md#infrastructure).

## Hata modları {#failure-modes}

| Belirti | Neden | Çözüm |
| ------- | ----- | ----- |
| Uygulama "waiting for infrastructure" aşamasında takılı kalıyor | Kritik servis sağlıksız veya zaman aşımına uğruyor | Kontrol etmek için `omnitron infra status`; `startupTimeout` değerini artırın |
| `omnitron infra up` port çakışması bildiriyor | İki yığın aynı port için yarışıyor | Yığın ayarlarında `portOffsets` kullanın |
| Uzlaştırıcı (reconciler) konteyneri sürekli yeniden oluşturuyor | İmaj değişti ancak önbellek bayat | `docker pull` veya `omnitron infra reset` |
| Uygulamada hayalet ortam değişkenleri | Eski servis bildirimi temizlenmedi | Hayalet temizleyici otomatik olarak halleder; saklama penceresinden sonra yeniden çalıştırın |
| Sağlık kontrolü geçiyor ama uygulama bağlanamıyor | Ağ güvenlik duvarı / Docker ağ uyuşmazlığı | Konteynerin doğru ağda olduğunu doğrulayın; `omnitron infra logs <service>` ile kontrol edin |

## Kaçınılması gereken kalıplar {#anti-patterns}

- **Uygulama kodunda `DATABASE_URL` değerini sabit kodlamak.** Alt sistemin tüm amacı bunu enjekte etmektir. `process.env.DATABASE_URL` okuyun.
- **Temel servislerde `critical: true` ayarını atlamak.** Bu olmadan uygulama, veritabanı hazır olmadan başlar ve sert bir şekilde çöker. Varsayılan `true` değeridir; öyle bırakın.
- **Geliştirme (dev) ve hazırlama (staging) ortamları arasında DB ofsetleri olmadan bir `redis` örneğini paylaşmak.** Anahtar uzayları çakışır. `portOffsets` ve `redisDbOffset` kullanın.
- **Bir veritabanını temizlemek için konteyner sıfırlamasını kullanmak.** Sıfırlama, adlandırılmış birimleri korur. İçeriğini değiştirmek için veritabanının kendi gözden geçirilmiş bakım prosedürünü kullanın.
- **Gizli verileri ortam şablonlarına değişmez değer olarak gömmek.** `${secret:X}` şablonunu kullanın; arka plan servisi enjeksiyon zamanında şifreyi çözer.
- **Çözümleyiciyi atlayıp Docker compose dosyasını elle yazmak.** `omnitron.config.ts` dosyasından sapmalar uzlaştırıcının sürekli yeniden deneme döngüsüne (thrashing) girmesine yol açar.

## Sağlama öncesi hazırlık {#readiness-before-provisioning}

Bir ortamı başlatmadan önce `omnitron stack diagnose <project> <stack>` komutunu veya **Stacks → Diagnose** bölümünü kullanın. Bu işlem bir gözlemdir; uygulama kancalarının (hook) deneme çalıştırması değildir. Bağlantı noktalarını ayırmadan veya yeni bir sahip kaydetmeden, sağlama ile aynı çözümleyiciyi kullanarak yerel altyapı planını çözümler.

Otomatik olarak çıkarılan veritabanı ve bucket gereksinimleri, açıkça yapılan bağlantı noktası veya kimlik bilgisi geçersiz kılmalarından sonra da korunur. Aynı konteyner için çakışan bildirimler, ilk uygulamanın belirtimini sessizce seçmek yerine planı reddeder. Geçersiz bir servis ön ayarı, farklı bir eski plana geri dönmek yerine çözümlemenin başarısız olmasına yol açar. Kapsam için [Console hazırlık raporları](./console.md#stacks) bölümüne, otomasyon için ise [CLI çıkış kodları](./cli.md#stack-management) bölümüne bakın.

## Ayrıca bakınız {#see-also}

- [Yapılandırma](./configuration.md) — `infrastructure: { ... }` tanımının bulunduğu yer
- [CLI](./cli.md#infrastructure) — `omnitron infra ...`
- [Servisler referansı](./services-reference.md) — `OmnitronInfra` yöntemleri
- [Mimari](./architecture.md#infrastructure-subsystem) — bunun mimarideki yeri
