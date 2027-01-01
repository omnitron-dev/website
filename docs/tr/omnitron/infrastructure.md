---
sidebar_position: 8
id: "tr/omnitron/infrastructure"
slug: "/tr/docs/omnitron/infrastructure"
title: "Altyapı"
description: "Postgres / Redis / S3 / özel konteynerlerin bildirimsel olarak sağlanması."
locale: "tr"
canonicalId: "omnitron/infrastructure"
canonicalSha256: "e0cf3009a85e6383"
---

# Altyapı {#infrastructure}

Omnitron, altyapıyı **uygulamalarınızın bildirimsel (declarative) bağımlılıkları**
olarak ele alır. Bir uygulama neye ihtiyacı olduğunu (bir Postgres veritabanı,
bir Redis örneği, özel bir blokzincir daemon'ı, herhangi bir şey) bildirir.
Sahip olan yığın eksik servisleri sağlar, bağlantı parametrelerini çözümler ve
uygulama başlangıcında bunları enjekte eder. Bir düğüm tahsisi (node allocation) veya
harici olarak yönetilen bir yığın ise, bu servislerin başka bir kopyasını sağlamadan
açık bağlantı ayarlarını kullanır.

Yerleşimleri ve bağlamaları incelemek için [topoloji çalışma alanını](./topology.md) kullanın.
Düğümler arası onarım, kaynak duyarlı yerleşim ve veri kurtarma işlemleri
[kontrol düzlemi tasarımını](./resilient-control-plane.md) izler; tek başına bir
konteyner sağlamak bu garantileri uygulamaz.

`apps/omnitron/src/infrastructure/` dizinine göre doğrulanmıştır:

:::filetree{title="infrastructure/"}
- `infrastructure.service.ts` — orkestratör servisi
- `service-resolver.ts` — her yığın için doğru sağlayıcıyı seçer
- `container-runtime.ts` — Docker sağlayıcısı
- `stack-infra-manager.ts` — yığın başına yaşam döngüsü
- `server-registry.ts` — bare-metal bağlantı kayıt defteri
- `config-normalizer.ts` — şema doğrulama
- `host-ingress.service.ts` — Paylaşımlı host ingress yaşam döngüsü
- `host-ingress-config.ts` — Host ağ geçidi yapılandırması
- `infrastructure-gate.ts` — hazırlık bariyeri (bağımlılıklar sağlıklı olana kadar uygulama başlatmayı engeller)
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

Ekosistem katmanı "5432 portunda şu veritabanlarıyla Postgres çalıştırıyoruz" der;
uygulama katmanı ise "Şu ortam değişkenleriyle `main` veritabanına erişime
ihtiyacım var" der. Çözümleyici (resolver) bu ikisini birbirine bağlar.

## Altyapı sahipliği {#infrastructure-ownership}

Bağımlılık keşfi, bir uygulamanın neye ihtiyacı olduğunu yanıtlar. Her düğüme bu
bağımlılığı sağlama veya migrasyonlarını çalıştırma izni vermez. Bir yığının
`infrastructureOwnership` alanı bu sorumluluğu bildirir:

| Mod | Sorumluluk |
| --- | ---------- |
| `stack` (varsayılan) | Yığın, keşfedilen gereksinimleri altyapı bildirimleriyle birleştirir, servisleri sağlar ve migrasyonların sahipliğini üstlenir |
| `controller` | Oluşturulan yerel bir düğüm tahsisi, uygulamaları denetleyici (controller) tarafından sağlanan bağlantı ayarlarını kullanarak başlatır; `managedOrigin` alanı kaynak projeyi/yığını tanımlar |
| `external` | Yığın, uygulamaları açıkça yapılandırılmış mevcut servislere karşı başlatır; kaynak sağlama ve migrasyonların sahipliği harici bir operatöre aittir |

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

Kaynak yığının altyapısından denetleyici sorumlu olmaya devam eder. Düğüm
tahsisinin yeniden başlatılması, uygulama gereksinimlerini yeni
`sample/deployed` konteynerleri olarak yeniden yorumlamamalı, varsayılan
veritabanı/Redis uç noktalarını ikame etmemeli veya migrasyonları yeniden
çalıştırmamalıdır. Oluşturulan tahsis, çözümlenmiş uygulama yapılandırmasını ve
açık kaynak bağlamasını (binding) korur. Bu durum Omnitron'un kaynak sağlama ve
migrasyon aşamalarını yönetir; uygulamanın kendi sahip olduğu başlangıç
kancaları (startup hooks) hâlâ uygulamanın kendi yapılandırmasını izler ve aynı
sahiplik politikasına uymak zorundadır.

Sahip olmayan (non-owning) modlar yalnızca yerel uygulama tahsisleri için geçerlidir;
denetleyicinin uzak/küme (remote/cluster) yığını için geçerli değildir. Bunlar
yığın düzeyindeki altyapı bildirimlerini ve `serviceOverrides` ayarlarını reddeder,
diğer yığınlara ait ekosistem varsayılanlarını yok sayar; uygulama bağlantılarını
açıkça sağlayın. Sahip olan bir yığın, yalnızca bazı bağımlılıklar harici
olduğunda servis başına harici geçersiz kılmaları (overrides) kullanmaya devam
edebilir. Sahiplik tanılamaları bu durumları kullanılamayan bir Docker daemon'ından
ayırt eder. Harici hazırlık durumu; uç nokta erişilebilirliği, kimlik bilgileri
ve şema uygun kontrollerle doğrulanana kadar **unknown** (bilinmiyor) olarak kalır;
kaynak sağlamayı atlamak bir veritabanının hazır olduğunun kanıtı değildir.

Bir sahiplik yenilemesi, bir yığın sahip olmayan duruma geçtiğinde geçersiz
kalmış süreç içi izleyicileri (in-process monitors) serbest bırakabilir. Konteynerleri
durdurmaz veya kaldırmaz, birimleri (volumes) değiştirmez ya da migrasyon
çalıştırmaz. `managedOrigin` içeren ancak açık sahiplik modu olmayan eski bir
tahsis, migre edilene kadar fail-closed (güvenli kapalı) biçimde başarısız olur.
Bağlı olmayan eski bir oluşturulmuş yapılandırma adından tanınamaz; denetlenmiş bir
kaynak bağlamasına ve uyumlu bir çalışma zamanına ihtiyaç duyar. Yeni oluşturucu,
çalışan düğümleri geriye dönük olarak düzeltmez.

`--keep-infrastructure` ile yapılan bir bakım durdurması da kalıcı bir koruma
politikası tutar. İncelenmiş korumalı başlatma (preservation start), kaynak
sağlama veya kurulum ve migrasyonları yeniden çalıştırma yapmadan mevcut yerel
kaynakları yeniden kontrol eder. Düz başlatmalar ve otomatik başlatma (autostart)
bu politikayı atlayamaz. Tutulan sürümü devam ettirirken [korumalı başlatma incelemesini](./cli.md#restart-with-preserved-infrastructure)
izleyin; yalnızca bu değişiklikler amaçlandığında ayrıca incelenmiş mutabakatı
(reconciliation) seçin.

## Hazırlık durumu zorunlu servis kurulumunu da içerir {#readiness-includes-required-service-setup}

Çalışan bir konteyner, başarılı bir yerel sağlık yoklaması (health probe) ve
tamamlanmış servis kurulumu birbirinden ayrı gerçeklerdir. Omnitron üçünü de
tutar. `postProvision` içeren bir ön ayarın (preset), altyapı hazır hale
gelmeden önce başarıyla tamamlanması gerekir. PostgreSQL veritabanı oluşturma
ve gerekli eklentiler ile anonim erişimin devre dışı bırakıldığı MinIO bucket
oluşturma zorunlu kurulumlardır. Kısmi başarı, yığının hazır olduğunu bildirmesine
izin vermez; tanılama çıktısı başarısız olan bildirimi tanımlar.

Kurulum durumunu ve nedenini görmek için `omnitron infra status --stack <project>/<stack>`
veya `omnitron stack status <project> <stack>` komutunu kullanın. Console da
Containers ve yığın altyapısı görünümlerinde aynı kanıtları gösterir. Docker sağlık
sütunu yerel yoklama sonucu olarak kalır; başarısız bir kurulumun yanında
`healthy` yazabilir. `pending` kurulumun henüz tamamlanmadığı anlamına gelir, `ready`
gözlemlenen konteyner nesli için tamamlanmayı onaylar ve `failed` nedenini içerir.
Mevcut olmayan bir kurulum gözlemi **doğrulanmamış** sayılır; eski bir daemon veya
yalnızca yerel (native-only) bir listeleme kurulumun başarılı olduğunu kanıtlayamaz.
Yerel daemon kullanılamadığında kapsamı belirtilmemiş `infra status` komutu
yalnızca yerel verileri etiketler.

`--stack` olmadan envanter bu makineyi kapsar. `--stack example/dev` ile
denetleyici genel projeyi ve yığını çözümler, ardından kayıtlı sahiplik
etiketlerine göre yerel konteynerleri seçer. Uzak veya küme yığını için yanıt
düğümlerinden gelir. Sıfır servis bildiren bir düğüm, envanterini hiç bildirmeyen
bir düğümden ayrı olarak tanımlanır. Eksik düğüm başına kapsam sıfır olmayan bir
çıkış kodu döndürür ve yanıt veren düğümlerin satırlarını korur. Denetleyici
istenen yığını çözümleyemezse komut hatayı bildirir.

Başarısız kurulum, yerel sağlık durumu izin verdiği sürece sınırlı geri çekilme
(bounded backoff) ile yeniden denenir. Bu işlem aksi halde sağlıklı olan bir
konteyneri yeniden başlatmaz. Yeni konteyner kimliği, yeniden başlatma zamanı
veya değişen kurulum bildirimleri önceki onayı geçersiz kılar. Arka uç devri
(backend handoff) gözlemleri korur; yerel yoklama başarısız bir kurulumu silemez.
Daha eski bir arka uç, geri alma (rollback) sonrasında bu yeni kurulum
tanılamalarını zorunlu kılmaz.

Özel ön ayar kancaları idempotent olmalı ve herhangi bir zorunlu adım hatasında
hata fırlatmalıdır. PostgreSQL eklentileri seçilen imajda mevcut olmalıdır. MinIO
kurulum yeniden denemeleri, daha eski bir yapılandırma tarafından oluşturulmuş bir
bucket için bile `anonymous=none` ayarını geri yükler. Kurulum hataları Titan
tanılamalarını kullanır ve metni sınırlamadan önce bilinen servis kimlik
bilgilerini maskeler (redact). Bir altyapı hazırlık sonucu; uygulama şeması
migrasyonlarını, harici servisleri veya uçtan uca uygulama sağlığını doğrulamaz;
bunların ayrı kontrolleri vardır.

Yerel regresyon kontrolü `node test/runtime/preset-readiness.mjs dist` (derlemeden
sonra `apps/omnitron` dizininden çalıştırılır), önbelleğe alınmış PostgreSQL ve
MinIO ön ayar imajlarını gerektirir. Yalnızca ağı veya yayınlanmış portu olmayan,
sınırlı CPU/bellek ve bellek destekli veriye sahip özel konteynerler oluşturur ve
ardından tam olarak bu konteynerleri kaldırır.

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

Girdi başına desteklenen iki biçim vardır:

- **Ön ayar kısayolu (Preset shorthand)** — `{ preset: 'postgres', config?: {...} }`.
  Ön ayar kayıt defteri tam bir `IServiceRequirement` yapısına genişler.
- **Tam gereksinim (Full requirement)** — özel servisler için doğrudan
  `IServiceRequirement` nesnesi.

### Yerleşik ön ayarlar {#built-in-presets}

| Ön ayar | Tür | Varsayılan portlar | Notlar |
| ------- | --- | ------------------ | ------ |
| `postgres` | database | `5432` | Yapılandırılabilir eklentiler, veritabanları, sürüm |
| `redis` | cache | `6379` | Yapılandırılabilir maxmemory politikası |
| `minio` | storage | `9000` (API), `9001` (konsol) | Bucket'lar, kota, herkese açık/özel |
| `openresty` | gateway | `8080` | `configDir` bağlar, çalışırken yeniden yüklenebilir Lua |
| `tor` | daemon | yapılandırılabilir | Hidden service desteği |

Ön ayarlar sürümlendirilmiştir: omnitron sürümünü yükseltmek ön ayar
varsayılanlarını değiştirebilir, ancak her proje kendi ekosistem yapılandırmasını
sabitler.

### Eski biçim {#legacy-shape}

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

Geriye dönük uyumluluk için hâlâ çalışır, ancak bundan böyle standart biçim
birleştirilmiş `services: { ... }` haritasıdır.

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

Çözümleyici bunu ekosistem düzeyindeki bildirimle birleştirir ve uygulama başına
ortam değişkeni enjeksiyonunu üretir.

### Kısayol mantıksal değerleri {#shorthand-booleans}

| Bildirim | Etki |
| -------- | ---- |
| `"database": true` | Paylaşımlı Postgres içinde bu uygulama için otomatik olarak bir veritabanı oluştur; `DATABASE_URL` enjekte et |
| `"database": { "dialect": "mysql" }` | Lehçe (dialect) ipucu (ön ayar mimarisi alternatifleri destekler; bugün yalnızca `postgres` yerleşik olarak gelir) |
| `"redis": true` | Paylaşımlı Redis konteynerinde otomatik olarak bir Redis DB indeksi ata; `REDIS_URL` enjekte et |
| `"s3": true` | Paylaşımlı MinIO üzerinde varsayılan bucket (`image` / `docker.image` ile sabitlenmedikçe birlikte gelen MinIO Dockerfile'ından derlenir) |
| `"s3": { "bucket": "X", "quota": "10gb" }` | Kotalı adlandırılmış bucket |

`database.dedicated` ve `redis.dedicated`, gelecekteki uyumluluk için TypeScript
arayüzünde mevcuttur ancak çözümleyici tarafından **okunmaz** — bir yığındaki
her uygulama tek bir PostgreSQL konteynerini (ayrı veritabanları) ve tek bir
Redis konteynerini (ayrı DB indeksleri) paylaşır. Bir uygulama izole bir sunucu
gerektirdiğinde ayrı bir yığın veya açık bir `serviceOverrides.external` ana bilgisayarı
kullanın.

### Özel altyapı {#custom-infrastructure}

Ön ayarların ötesinde altyapıya ihtiyaç duyan uygulamalar için
`infrastructure: { <name>: {...} }` altında tam bir `IServiceRequirement` bildirin.

## `IServiceRequirement` — evrensel biçim {#iservicerequirement--the-universal-shape}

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

| Şablon | Çözümlendiği değer |
| ------ | ------------------- |
| `${host}` | Sağlayıcı tarafından çözümlenen ana bilgisayar adı / IP |
| `${port:<name>}` | Adlandırılmış port için çözümlenen port |
| `${secret:<name>}` | Çalışma zamanında şifresi çözülmüş gizli değer (secret) |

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

Uygulama başlangıçta birebir `SEARCH_URL=http://localhost:9200` ve
`SEARCH_API_KEY=<decrypted value>` alır.

### Ağ modları {#network-modes}

`networkMode`, tek bir bildirimin ortama göre farklı biçimde kaynak sağlamasına
olanak tanır:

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

## Kaynak sağlama akışı {#provisioning-flow}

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

**Altyapı kapısı (infrastructure gate)** (`infrastructure-gate.ts`), `critical: true`
olan her servis sağlıklı olana kadar uygulamanın başlamasını engeller. Kritik
olmayan servisler en iyi çaba (best-effort) esasına göre ele alınır.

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

`IServiceOverride` biçimi:

- `external: { host, ports }` — kaynak sağlamayı devre dışı bırak, mevcut bir
  sunucuya yönlendir.
- `docker: { ... }` — Docker yapılandırmasını geçersiz kıl.
- `bareMetal: { ... }` — bare-metal yapılandırmasını geçersiz kıl.
- `disabled: true` — bu yığın için bu servisi tamamen atla.

Geçersiz kılmalar, `<appName>/<serviceName>` anahtarları kullanılarak uygulama
kapsamlı da olabilir:

```typescript
serviceOverrides: {
  // Only the analytics app's search uses a custom image:
  'analytics/search': { docker: { image: 'opensearch:2.x' } },
}
```

## Docker sağlayıcısı {#docker-provider}

`dev` / `test` yığınları için varsayılan seçenek Docker'dır. Sağlayıcı:

1. İmajı çeker (yerelde yoksa).
2. Eksikse konteyner ağını oluşturur.
3. Konteyneri tanımlanan portlar / birimler / ortam değişkenleriyle başlatır.
4. Sağlıklı duruma geçene kadar (veya `startupTimeout` süresince) Docker'ın sağlık denetimini yoklar.
5. `ContainerState` bilgisini çözümleyiciye raporlar.

Konteyner yaşam döngüsü uzlaştırılır — sağlayıcı, tanımlanan servislerin çalışan konteynerlerle eşleşip eşleşmediğini düzenli olarak doğrular. Sapma gösteren konteynerler yeniden başlatılır; sahipsiz kalanlar kaldırılır.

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

`volumes` alanının bir dizi değil **eşlem** (`name → path | spec`) olduğuna ve konteyner ortam değişkenlerinin `env` değil `environment` olarak tanımlandığına dikkat edin. `privileged` / `capabilities` alanı yoktur.

### Konteyner kaynak sınırları {#container-resource-limits}

`docker.resources`, aynı tahsis edici aracılığıyla hem servis konteynerlerine hem de Docker uygulamalarına uygulanır:

```typescript
resources: {
  memory: '512m',
  memoryReservation: '256m',
  cpus: 0.5,
  shmSize: '64m',
}
```

Bellek boyutları Docker'ın ikili birimlerini kullanır. Pozitif bir RAM sınırı veya rezervasyonu en az 6 MiB olmalıdır; bir rezervasyon sıfırdan farklı bir katı sınırı aşamaz. Rezervasyon katı bir üst sınır değil, esnek bir hedeftir. Sıfır bellek veya CPU değeri o sınırı kaldırır; takas (swap) alanını yapılandırmaz. CPU değerleri sonlu, negatif olmayan ve nano CPU cinsinden tam olarak temsil edilebilir değerler olmalıdır. Sıfır paylaşımlı bellek boyutu Docker'ın varsayılanını seçer. Üst düzey `docker.shmSize` mevcut olduğunda `docker.resources.shmSize` değerini geçersiz kılar.

Doğrulama; ağlar, birimler veya konteynerler oluşturulmadan önce çalışır. Oluşturma sonrasında Omnitron, CPU kotası geçersiz kılmaları da dahil olmak üzere gerçek Docker `HostConfig` yapılandırmasını denetler; yalnızca hedeflenen belirtim etiketi, sınırların uygulandığının kanıtı değildir. Aynı gözlem, altyapı uzlaştırma ve devir benimseme süreçlerine de katılır.

**Mevcut dağıtımlar:** önceki sürümler, kaynak tanımlarını Docker'a iletmeden tutabiliyordu. Uzlaştırma artık durum bilgisi tutan servisler dahil bu konteynerleri yeniden oluşturma gerektirenler olarak raporlar. Bir bakım penceresinden önce planı, adlandırılmış birimleri, sabitlenmiş imajları ve gerçek sınırları inceleyin. Bir arka uç devri, uyumsuz altyapıyı sessizce kabul etmek yerine reddetmelidir; yeniden oluşturma gerektiğinde yeni konteyner kimliklerinin oluşması beklenir. Mevcut adlandırılmış birimler yeniden kullanılır, ancak konteynerin değiştirilmesi servisi kesintiye uğratır.

### `IVolumeMount` {#ivolumemount}

```typescript
interface IVolumeMount {
  source:    string;     // host path (bind mount) or named volume
  target:    string;     // path inside the container
  readonly?: boolean;
}
```

Adlandırılmış birimler talep üzerine oluşturulur ve konteyner yeniden başlatmalarında korunur. Bağlama noktaları (bind mount), konak yollarından birebir okuma yapar.

## Yalın donanım (bare-metal) sağlayıcısı {#bare-metal-provider}

`prod` yığınları için (veya Docker istemediğiniz her yerde) yalın donanım tedarik ipuçlarını tanımlayın. Bunlar Omnitron'a servisin hedef konakta nasıl kurulacağını / konumlandırılacağını / doğrulanacağını bildirir:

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

Yönetmediğiniz harici bir konak için `external: { host, ports }` içeren bir yığın `serviceOverride` tanımını tercih edin (aşağıya bakın) — bu, tedarik sürecini devre dışı bırakır ve yalnızca bağlantıyı kurar.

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

Burada bir servis keşif katmanı (`consul` / `k8s` sağlayıcısı) yoktur — yalın donanım yapılandırması kurulumu ve disk üzerindeki düzeni tanımlar. Canlı harici uç noktalar `serviceOverrides.external` üzerinden bağlanır.

### Konak paketlerini izleme {#tracking-host-packages}

Konak bağımlılıklarını, onları tüketen yalın donanım varyantının altında tanımlayın. Örneğin, sistem Tor vekil sunucusunu kullanan bir servis, konak dağıtımı için kararlı sürümü izleyebilir.

```json
{
  "apt": {
    "latest": ["tor", "tor-geoipdb"],
    "repository": "https://deb.torproject.org/torproject.org"
  }
}
```

İsteğe bağlı HTTPS deposu, kendi `<VERSION_CODENAME>/main` ikili kanalını seçer. Bunu düğümde kapsamı belirlenmiş bir `Signed-By` anahtarıyla yapılandırın. Depo belirtilmezse adayı konağın APT politikası seçer. `Requires=tor@default.service` gibi bir systemd bağımlılığı servislerin başlama sırasını düzenler ve paket sürüm kısıtlaması taşımaz.

`omnitron infra inspect <project>/<stack>` yerel dizinleri okur ve kurulu ile aday sürümleri, paket tutmaları (hold) ve kaynak uyumsuzluklarını raporlar. Yöneticiler aynı kanıtları Console'da **Stacks → Diagnose → Inspect hosts** altında okuyabilir. Yığın tedariki, sürümleri çözümlemeden önce yetkisiz, özel bir `0700` APT durum dizininde paket listelerini yeniler. Önizleme, yeni geçişli bağımlılıkları listeler. Tedarik süreci seçimi yeniden kontrol eder ve kaldırmaları, sürüm düşürmeleri, diğer kurulu paketlerdeki değişiklikleri veya değişen bir bağımlılık kümesini reddeder. Paket bakımcı betikleri servisleri yeniden başlatabileceğinden canlı bir yükseltmeyi bakım penceresi içinde gözden geçirin. Paket kontrolleri inceleme ve tedarik sırasında çalışır. Dağıtımlar arasında güncellemelere ihtiyaç duyduğunuzda konakta zamanlanmış yama bakımı yapılandırın.

Dağıtım paketleri yerine doğrulanmış arşivler olarak sunulan yalın donanım servisleri için `binaryRelease` (`name`, `version`, `executables` ve `url`, `sha256` ile isteğe bağlı `directory` içeren mimari bazlı `archives[arch]`) tanımlayın. Tedarik süreci, konağın Python 3.9+ doğrulayıcısını kullanarak arşiv özetini doğrular ve çalıştırılabilir dosyaları `/opt/omnitron/binaries/<name>/<version>` altına çıkarır.

Docker `tor` ön ayarının ayrı bir paket yaşam döngüsü vardır. Alpine 3.24 giriş noktası, konteynerde zaten kurulu bir paket olduğunda bile başlangıçta Tor'u kararlı daldan çözümler. Çalışan süreçler yeniden başlatılana kadar mevcut ikili dosyalarını korur. Sistem vekil sunucusunu ve onion ağ geçidini bağımsız olarak inceleyin.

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
  healthCheckDeclared?: boolean;
  healthCheck?: {
    completedAt:    string;
    exitCode:       number;
    startedAt?:     string;
    failingStreak?: number;
    retries?:       number;
    maxAgeMs?:      number;
  };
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

Sağlık durumu, yalnızca konteyner `running` durumundayken güncel bir Docker yoklamasıdır. Durdurulmuş, duraklatılmış veya yeniden başlatılan bir konteyner, yaşam döngüsü durumunu ve `health: none` bilgisini raporlar; Docker'ın önceki çalışmasından kaydettiği yoklama güncel bir karar olarak yeniden kullanılmaz. `startedAt` ve `healthCheck` (`{ completedAt, exitCode }`), `IStackInfraStatus['services'][name]` üzerinde yalnızca konteyner `running` durumundayken, `exitCode` güvenli bir tam sayı olduğunda ve nanosaniye hassasiyetli karşılaştırma `completedAt >= startedAt` koşulunu doğruladığında doldurulur — aynı milisaniye içinde bile önceki bir konteyner örneğinden kalan yoklamalar atılır. `healthCheck`, tamamlanan son yerel yoklamaya ait tanılama üst verisidir (genel `health` değerinden farklıdır ve daha yeni bir yoklama tamamlanmadığı sürece yoklamalar arasında tekrar edebilir). Koruma kabulü (preservation admission) ve `doctor` (`infra.health-probe`) güncel yerel yoklamaları zorunlu kılar: mevcut `(containerId, startedAt)` için tamamlanan son yoklama eksik, bayat (varsayılan olarak 60 saniyeden veya `interval + timeout` süresinden eski) veya başarısız (`exitCode !== 0` ya da `failingStreak > 0`) ise Docker'ın genel `healthy` dizesi artık yeterli değildir; koruma ön kontrolü `probe-unverified` ile engeller. Çıkış hataları, OOM sonlandırmaları ve nedenleri `error` alanında kalmaya devam eder. Aynı okuma CLI, Console (**Not ready**) ve topolojiyi besler.

Yerel bir Docker arka plan programı (daemon) yeniden başlatıldıktan sonra, `255` koduyla çıkış yapan ve korunan `always`/`unless-stopped` konteynerleri, iki dakika içinde bir kardeş konteyner yeniden başlatıldığında otomatik olarak kurtarılır ve yeniden yüklenen bir checkout ağ geçidi, bağlı ağaçlarını ve Lua baytlarını yeni işçilere karşı doğrular (eski arka uçları bağlamak için `omnitron stack revalidate --checkout-restart` veya `xec update revalidate` kullanın).

## Uzlaştırma döngüsü {#reconcile-loop}

Daemon içinde periyodik bir uzlaştırıcı çalışır:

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

Uzlaştırıcı her 30 saniyede bir ve ayrıca talep üzerine (`omnitron infra up` /
`infra down`) çalışır.

### Değişen bildirimlerin uygulanması {#applying-changed-declarations}

Bir projenin yapılandırması yeniden okunduktan sonra, durdurulmuş veya başarısız olmuş
stack'ini başlatmak mevcut altyapı bildirimini yeniden çözümler. Yerel yönetici ve
alıcı düğüm bu planı aynı sağlama (provisioning) yolu üzerinden uygular. Mevcut bir
gözlemci (observer) yeniden kullanılır; ilk bildirimi kalıcı bir önbellek değildir.
Halihazırda çalışan bir stack'i başlatmak idempotent kalır ve yapılandırma değişikliklerini dağıtmaz.

Değişen bir imaj, ortam değişkeni, bağlama (mount), komut veya yerel sağlık kontrolü
normal spesifikasyon uzlaştırmasından geçer. Yalnızca etkilenen konteynerler yeniden
oluşturulur; değişmeyen servisler yerel kimliklerini korur. Adlandırılmış birimler
(named volumes) yerinde kalır. Veritabanı veya bucket kurulumunu değiştirmek,
konteyner spesifikasyonu değişmemiş olsa bile önceki hazırlık (readiness) sonucunu
geçersiz kılar ve zorunlu kurulumun yeniden başarılı olması gerekir. Konteyner değişimi
etkilenen servisi kesintiye uğratabilir: değişmiş bir bildirimi uygulamadan önce bu
kesintiyi planlayın ve veri/şema uyumluluğunu doğrulayın.

Önceki tanım değiştirilmeden önce adayın tamamı çözümlenir. Önceki sağlık taramaları,
yerel uzlaştırma ve uç nokta temizliği önce tamamlanıp boşaltılır (drain). Eşzamanlı
sağlama, durdurma, sahiplik yenileme veya arka uç devri (backend handoff), aynı stack
için çakışan bir işlemi sessizce onaylayamaz. Başarısız bir yeniden deneme, tanılama ve
yeniden deneme için gözlemciyi ve kabul edilen istenen durumu korur. Geçersiz bir
çözümleme önceki tanımı bozulmadan bırakır.

Bir bildirimi kaldırmak gözlemcisini serbest bırakır; o konteyneri veya verilerini
**silmez**. Açıkça kaldırma işlemi, stack'e ait kaynaklar için hâlâ olağan gözden
geçirilmiş durdurma yolunu gerektirir. Yalnızca izlemeye yönelik sahiplik yenilemesi de
ayrı kalır: korunan bir konteynerin spesifikasyonunu değiştiremez.

Derlemeden sonra yerel yeniden yapılandırmayı, idempotent yeniden denemeyi ve korunan
bir birim işaretçisi (volume sentinel) ile gözden geçirilmiş durdurma/başlatmayı test
etmek için `apps/omnitron` dizininden
`node test/runtime/stack-infrastructure-reconfiguration.mjs dist receipt.json`
komutunu çalıştırın. Test düzeneği önbelleğe alınmış `alpine:3.24` imajından iki izole
konteyner kullanır, hiçbir port yayımlamaz ve doğrulamadan sonra yalnızca kendi
konteynerlerini ve geçici birimini kaldırır.

### Durdurduğunuz bir konteyner geri gelir {#a-container-you-stopped-comes-back}

Operatörlerin ilk karşılaştığı dal budur ve başka bir şeyle karıştırmak kolaydır.
**Bildirilmiş ancak çalışmayan bir servis bir döngü (tick) içinde yeniden başlatılır**
— siz durdurduktan en fazla 30 saniye sonra `docker stop` geri alınmış gibi görünür.
Daemon `Service not running — auto-restarting` günlüğünü yazar.

Altyapıya karşı bir kesintiyi yeniden oluşturmaya çalışmadan önce bunu bilmekte fayda
var: `docker stop sample-dev-redis`, servisi kapalı tutmak yerine yalnızca bir sonraki
uzlaştırma döngüsüne kadar sürer. Konteynerin kendi `RestartCount` değeri `0` olarak
kalırken — bunu Docker yapmamıştır — `StartedAt` değeri ilerler; bunu bir Docker
yeniden başlatma politikasından ayırt etmenin yolu budur. Bir servisi kapalı tutmak için
onu `omnitron infra down` ile durdurun (bu, uzlaştırıcının düzelttiği bir sapma değil,
bildirilmiş bir niyettir) veya daemon'ın yönetmediği tek kullanımlık bir konteyner
çalıştırın.

### Denemeyi ne zaman bırakır {#when-it-stops-trying}

Başarısız bir yeniden başlatma üstel geri çekilmeye (exponential backoff) girer: 30
saniyeden başlar ve 15 dakikalık üst sınıra kadar iki katına çıkar. Çalışan
**sağlıksız** bir konteynerin kurtarılması aynı gecikmeyi kullanır ve yeni konteyneri
henüz sağlıklı hale gelmemiş başarılı bir oluşturma dahil her yeniden oluşturma
girişimini sayar. `starting`, bilinmeyen sağlık durumu ve başarılı bir oluşturma çağrısı
kurtarmayı sağlamış sayılmaz. Başarısız olmuş zorunlu bir kurulumu bulunmayan ve
`healthy` olarak gözlemlenen (veya yerel prob bildirmeyen) çalışan bir konteyner
gecikmeyi sıfırlar. Geri çekilme, daemon'ın tanılama günlüğünde görünür kalır.

Sağlıksız konteyner kurtarma işlemi aşağıdakilerin tümünü gerektirir:

- Aynı tam konteyner kimliği ve `StartedAt` için tamamlanmış, başarısız olmuş farklı
  Docker probları; önbelleğe alınmış tek bir sonucu yeniden okumak başka bir
  başarısızlık olarak sayılmaz.
- Söz konusu sağlıksız örneğin (incarnation) ilk geçerli gözleminden bu yana en az 60
  saniye geçmiş olması ve süre sınırında veya sonrasında yeni bir başarısızlık görülmesi.
- Son probun 60 saniyeden daha eski olmaması, gelecek tarihli veya mevcut konteyner
  başlangıcından önce tarihlenmiş olmaması. Eksik veya geçersiz yerel kanıt, konteyneri
  yerinde bırakır ve kurtarmanın neden beklediğini günlüğe kaydeder.
- Süresi dolmuş bir yeniden deneme gecikmesi ve kaldırmadan hemen önce taze bir yerel
  inceleme. Kurtarılmış, yeniden başlatılmış veya değiştirilmiş bir konteyner bu kararı
  iptal eder.

Docker'ın kendi `restarting` durumu yerel yeniden başlatma politikasına bırakılır.
Otomatik sağlık kurtarma ve olağan sağlama aynı konteyner başına mutasyon kilidini
kullanır ve izleme sahipliği devredilmeden önce her ikisi de tamamlanıp boşaltılır
(drain). Yalnızca eşleşen Omnitron tahsis etiketlerine sahip tam yerel kimlik
kaldırılabilir. Prob komut çıktısı `healthCheck` alanından hariç tutulur; üstveri
yalnızca tamamlanma zamanını ve çıkış kodunu içerir, böylece komut çıktısı bu tanılama
alanı üzerinden sızamaz.

Arka uç devri, yerel başarısızlık kanıtlarını ve yeniden deneme gecikmelerini korur.
Daha eski bir anlık görüntüyü (snapshot) içe aktarmak yeni bir onay penceresi
başlatır: geçmiş yoklama sayıları farklı başarısızlıkları kanıtlayamaz. Daha eski bir
arka uca geri dönüş (rollback), o sürümün kurtarma politikasını geri yükler; daha yeni
güvenlik garantilerini korumaz.

Docker'ın gerçek prob zaman damgalarını ve geçen ek süreyi doğrulamak için derlemeden
sonra `apps/omnitron` dizininden `node test/runtime/native-health-recovery.mjs dist`
komutunu çalıştırın. 0,25 CPU, 32 MiB bellek ile ağ, port veya birim olmadan tek bir
tek kullanımlık konteynerde önbelleğe alınmış `alpine:3.24` imajını kullanır. En az
60 saniye boyunca gerçek başarısızlığı ve kurtarmayı gözlemler, ardından yalnızca kendi
konteynerini kaldırır.

## Hayalet uç nokta temizleyicisi {#phantom-endpoint-janitor}

Çöken veya kaldırılan uygulamalar durum deposunda (state store) bayat ortam
değişkeni enjeksiyonları bırakır. Hayalet temizleyici (phantom janitor) bunları
süpürür:

- Yalnızca kaldırılmış uygulamalar tarafından referans verilen uç noktalar → hayalet
  (phantom) olarak işaretlenir.
- Saklama penceresinden daha eski hayalet uç noktalar durum deposundan düşürülür.
- Açıkça talep edilmedikçe alttaki Docker konteynerleri kaldırılmaz (operatör verileri
  saklamak isteyebilir).

## Altyapıda gizli bilgiler {#secrets-in-infrastructure}

Servis başına `secrets` aracılığıyla bildirilir:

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

`:` öncesindeki dize şablonlarda kullanılan mantıksal addır; `{ secret: 'X' }` ise
daemon'ın şifrelenmiş gizli bilgi deposundaki (`omnitron secret set X ...`) bir
anahtara karşılık gelir. Gizli bilgiler **enjeksiyon anında** çözümlenir — asla diske
yazılmaz.

## Servis başına sağlık kontrolleri {#health-checks-per-service}

Bir sağlık kontrolü, iç içe prob bloklarından oluşan bir küme değil, tek bir
ayrıştırılmış (discriminated) `{ type, target }` çiftidir:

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

Dört prob türü vardır — `http`, `tcp`, `command` ve `jsonrpc` (JSON-RPC 2.0 daemon'ları
ve RPC düğümleri için). Altyapı geçidi (infrastructure gate), bağımlı uygulamalar için
başlatma geçidini ne zaman açacağına karar vermek üzere bunları kullanır.

### Sınırlandırılmış JSON-RPC probları ve özel prob hesapları {#bounded-jsonrpc-probes}

`boundedProbe: true` seçeneğini etkinleştirmediğiniz sürece JSON-RPC sağlık kontrolleri
mevcut `CMD-SHELL` komutunu ve `containerSpecHash` değerini korur (açık bir
`docker.healthCheck` her zaman önceliklidir). `boundedProbe` ayarını değiştirmek,
değişmez Docker sağlık kontrolünü değiştirir ve her iki yönde de gözden geçirilmiş
konteyner değişimi gerektirir (`--infrastructure preserve` spesifikasyon uyuşmazlıklarını
reddeder):

- **Bütçelenmiş zaman aşımları ve güvenli `curl` bayrakları:** Dış Docker
  `timeout >= 2ms` (varsayılan `'10s'`) gerektirir. Omnitron toplam aktarım süresini
  Docker zaman aşımının %80'i, bağlantı zaman aşımını ise bunun yarısı ve en fazla `2s`
  olacak şekilde bütçeler (en az `1ms`; örneğin `10s` → `2s` bağlantı, `8s`
  `--max-time`) ve `curl -q -sf --globoff --noproxy '*'` komutunu çalıştırır (`.curlrc`,
  proxy'ler ve URL globbing devre dışı bırakılır). `requireResult` olmadan, dış kabuğu
  `exec curl ... --output /dev/null` ile değiştirir.
- **Katı JSON-RPC 2.0 doğrulaması (`requireResult: true`):** Konteyner içinde
  `boundedProbe: true`, `curl` 8.4+ ve `jq` gerektirir. Yanıt boyutunu
  `--max-filesize 65536` (64 KiB) ile sınırlar ve curl çıkış kodunun `0`, HTTP
  durumunun `200` ve yanıtın tek bir JSON-RPC 2.0 nesnesi olduğunu doğrular
  (`jsonrpc == "2.0"`, `id == "health"`, `error` alanı yok, `has("result")`,
  `.result != null` — `false` ve `0` geçerlidir — ve sonlu sayılar). `jq` eksikse prob
  başarısız olur; prob çıktısının sızmaması için yanıt gövdesi ve ayrıştırma hataları
  atılır.
- **Kasa üzerinden sağlanan prob kimlik bilgileri (`probeNetrcFile` / `probeNetrcAuth`):**
  Kimlik bilgilerini [`omnitron secret sync-probe-netrc <name> --key <key>`](./cli.md#secrets-encrypted-at-rest)
  ile sağlayın veya döndürün; bu komut `$OMNITRON_HOME/probe-netrc/<name>/health.netrc`
  dosyasını yazar (`0700` dizininde `0600`). `docker.volumes` içinde **üst dizini** salt
  okunur olarak bağlayın (`readonly: true`; atomik döndürmeler sırasında eski inode'u
  sabitleyen doğrudan dosya bağlaması asla kullanmayın), ardından
  `probeNetrcFile: "<mountTarget>/health.netrc"`, `probeNetrcAuth: "basic" | "digest"`,
  `boundedProbe: true` değerlerini ayarlayın ve satır içi `auth` alanını dahil etmeyin.
  Çerezle kimlik doğrulaması yapan daemon'lar özel bir `command` veya
  `docker.healthCheck` gerektirir.

## API ağ geçidi entegrasyonu {#api-gateway-integration}

`gateway` yapılandırıldığında (ön tanımlı veya özel), Omnitron `configDir`
dizininizden ve otomatik oluşturulan upstream eşlemelerinden bir OpenResty
yapılandırması somutlaştırır. Bunu `gateway-generator.ts` yapar.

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

Bu, uygulama sürecinizin port değiştirebileceği ve operatör tarafından yazılan nginx
yapılandırmasının değişmeyeceği anlamına gelir — oluşturulan upstream eşlemesi her
zaman geçerli konumu gösterir. Yerel Unix alan soketlerine (Unix domain sockets)
yönlendirirken `GATEWAY_UPSTREAM_TRANSPORT=unix` ayarını yapın; Omnitron yalnızca TCP
upstream'leri gerektirdiğinde koşullu ana bilgisayar TCP güvenlik duvarı kuralları açar.

## Ana makineye ait genel ingress {#host-owned-public-ingress}

Çok kiracılı üretim Linux ana makinelerinde `OmnitronInfra`, uygulama yığınlarından ve daemon yeniden başlatmalarından bağımsız olarak tek bir genel OpenResty konteynerinin sahipliğini üstlenir. Bu konteyner özel `omnitron.host-ingress.*` etiketlerini taşır ve yığın sökümleri ile sıradan `infra down` işlemlerinin onu hiçbir zaman seçmemesi için `omnitron.managed`, proje ve yığın etiketlerini kasıtlı olarak içermez. Durum ve özel değişmez sertifika anlık görüntüleri `~/.omnitron/host-ingress` içinde bulunur (kısıtlayıcı izinlerle yedekleyin); yayınlama işlemi `@sha256:...` özetiyle sabitlenmiş bir imaja karşı `--pull never`, bir Linux `flock` kilidi ve sınırlandırılmış konteyner limitleri (`1` worker, `1` CPU, `256 MiB` RAM, `64` PID, `64 MiB` tmpfs) kullanır.

Ana makineyi bir kez yapılandırın (yapılandırmadan sonra ayarlar değiştirilemez; kontrol dinleyicisi yalnızca `127.0.0.1` adresine bağlanır):

```bash
omnitron --json infra ingress configure host.json
```

`host.json` dosyası `image` (`openresty/openresty@sha256:...`), `httpPort`, `httpsPort`, `controlPort`, `certificateRoot` ve `proxyPolicy` (`{ "mode": "cloudflare-only", "trustedCidrs": [...], "allowLoopbackProbes": false }` veya `{ "mode": "direct", "trustedCidrs": [] }`) alanlarını belirtir. Bilinmeyen HTTP ana makineleri ve bilinmeyen TLS SNI istekleri reddedilir.

Uygulamalar, tam `(project, stack, app)` sahip demetiyle anahtarlanan karşılaştır-ve-değiştir (compare-and-swap) nesilleri üzerinden rotalar yayınlar (`expectedGeneration: null` yalnızca ilk yayınlamada kullanılır; upstream hedefleri yalnızca açık `127.0.0.1` veya `::1` adresleriyle sınırlıdır; `maxBodyBytes` varsayılan olarak `16 MiB` değerindedir ve `1–128 MiB` sınırları içindedir):

| Komut | Etki |
| ------- | ------ |
| `omnitron --json infra ingress status` | Salt okunur durum: `generation`, `observedGeneration`, `applications`, `ownerRevisions`, `recoveryPending` |
| `omnitron --json infra ingress check <manifest>` | Salt okunur kabul kontrolü (sahiplik, ayrılmış portlar, şema, sertifika SAN/anahtar eşleşmesi; `nativeConfigValidated: false` bildirir) |
| `omnitron --json infra ingress validate <manifest>` | `current` durumunu değiştirmeden değişmez hazırlık + gerçek `nginx -t` doğrulaması (`nativeConfigValidated: true`, `ownerRevision` döndürür) |
| `omnitron --json infra ingress apply <manifest>` | Atomik sembolik bağ yayınlama + loopback nesil onayı (`preparedOwnerRevision` ve ilk eski `takeover` geçişini destekler) |
| `omnitron --json infra ingress remove <manifest>` | Diğer kiracıları koruyarak tek bir `(project, stack, app)` sahibini kaldırır |
| `omnitron --json infra ingress restore <manifest>` | Diğer kiracıları etkilemeden `expectedGeneration` + `expectedOwnerRevision` ile korunan şekilde tek bir sahibi `fromGeneration` nesline geri alır |
| `omnitron --json infra ingress rollback-takeover <manifest>` | İkinci bir kiracı katılmadan önce ilk sequence-1 eski kaynak devrini geri alır |
| `omnitron --json infra ingress recover` | Bir çökme sonrasında kesintiye uğramış bir yayınlama veya devir günlüğünü tamamlar ya da geri alır |

Bir dağıtım sırasında diğer kiracıları rahatsız etmeden tek bir kiracıyı bakıma almak için alan adlarını, TLS ayarlarını ve `reservedPorts` değerlerini koruyun ve konumlarını `[{ "path": "/", "deny": 503 }]` ile değiştirin (`503`, `Retry-After: 60`, `Cache-Control: no-store` döndürür). Uygulamaya ait bir host-network kaynağından ilk geçiş için, ilk `validate`/`apply` işleminde bir `takeover` tanımlayıcısı (`containerId`, `containerName`, `expectedLabels` ve sabitlenmiş yaprak DER `certificateSha256` yoklaması) sağlayın; `stack start --infrastructure preserve --dry-run` doğrulanmış önceki bileşeni `retainedIngress` altında izler. Tam bir `stack stop` işlemi artık rotaları geri çekildikten sonra orijinal projeyi kaldırmayı tamamlayabilir; sonraki hizmet veren nesli, etkin ana makine vekilini ve emekliye ayrılan önceki kimliği doğrularken tamamlanmamış bir durdurma sırasında otomatik yeniden oluşturmayı engeller. Bkz. [HOST-INGRESS.md](https://github.com/omnitron-dev/omni/blob/v0.4.45/apps/omnitron/HOST-INGRESS.md).

## Depolama kökleri ve toplu rezervasyonlar {#storage-roots-and-batch-reservations}

Yerel birimleri veya MinIO nesne depolamasını büyüten uzun süreli işler, boş disk alanı için yarışmak yerine denetleyiciye ait SQLite rezervasyonları üzerinden kapasite koordinasyonu yapabilir. VM imajları, yedekleme depolaması ve geçici dizinler için örneğe özel dosya sistemi kimliklerini (`device` + `inode`) `omnitron storage roots [--vm <path>] [--backing <path>] [--scratch <path>] [--native] (--check | --review <digest>)` ile kaydedin (başlangıç değerleri `OMNITRON_STORAGE_VM_ROOT`, `OMNITRON_STORAGE_BACKING_ROOT` ve `OMNITRON_STORAGE_SCRATCH_ROOT` üzerinden sağlanabilir, `SavedDaemonConfig.storageRoots` altında kalıcı olarak saklanır ve RPC daemon ayarlarında hiçbir zaman dışa açılmaz).

İki genel alt yol, paylaşılan kabul ve bütçe yardımcılarını dışa açar:

- **`@omnitron-dev/omnitron/storage-batch`** (`runStorageBatch`) — paylaşılan aygıtlar, bağlama noktası başına limitler ve VM/backing/scratch kökleri genelinde tepe büyümeyi (`minio-data` üzerinde `2x` büyümeyi hesaba katarak) rezerve eder, her toplu işi güncel bir gözleme karşı gönderir (`OmnitronInfra.observeStorage`, `reserveStorage`, `submitStorage`, `settleStorage`) ve bekleyen biletleri denetleyici yeniden başlatmaları boyunca korur. Kayıp bir yanıtın ardından, yeniden kesinleştirmeden veya göndermeden önce `OmnitronInfra.storageStatus` üzerinden uzlaştırma yapın.
- **`@omnitron-dev/omnitron/runtime-space`** (`runtimeReserveBytes`, `minioHeadroom`, `storageMargin`) — dosya sistemi başına rezervi (1–8 GiB aralığına sıkıştırılmış 1/64 kapasite) ve MinIO yazma payını (%1 taban artı boyutu bilinmeyen parçalar için 1 GiB veya boyutu bilinen parçalar için `2x`) hesaplar. Console **Containers → Check space** ve `omnitron doctor --volumes-only` aynı güvenlik paylarını okur.

## Korunan altyapı bağlamaları {#retained-infrastructure-bindings}

Bir yığını eski ana makine sahipliğindeki altyapıdan (`postgres`, `minio`, `nominatim`) geçirirken `OmnitronRetainedBindings` (`omnitron retained-bindings`), yerel Unix soketi üzerinden çift taraflı Ed25519 + X25519 ECDH-ES/A256GCM mühürleme kullanan açık bir emanetçi protokolü olarak çalışır:

| Komut | Etki |
| ------- | ------ |
| `omnitron retained-bindings identity` | Çift taraflı mühürleme için emanetçi açık anahtar kimliğini yazdırır |
| `omnitron retained-bindings approve <ticket> --expect <sha> --declaration <file> [--comparison <file>] [--options <file>]` | İncelenmiş bir eski bağlama biletini tam bildirim özetine karşı onaylar |
| `omnitron retained-bindings apply <id> --expect <sha> (--source-approval <file> \| --capsule <file>) --out <new-file>` | Onaylanmış bir bağlama kapsülünü yeni bir çıktı dosyasına mühürler veya uygular |
| `omnitron retained-bindings revoke <id> --expect <sha>` | Daha önce onaylanmış bir bağlama biletini iptal eder |

## CLI yüzeyi {#cli-surface}

| Komut | Etki |
| ------- | ------ |
| `omnitron infra up` | Tüm altyapıyı sağlar |
| `omnitron infra down` | Sahip olunan bağımsız konteynerleri gözlemlenen Docker ID'lerine göre durdurur ve kaldırır. Birimleri korunur. Eski `--volumes` bayrağı hata döndürür. |
| `omnitron infra status [--stack <project>/<stack>]` (`ps`) | Yerel ana makine envanteri veya seçili yığının gözlemlenen konteynerleri ve kurulumu |
| `omnitron infra logs [service] [-f] [-n N]` | Konteyner günlüklerini canlı olarak izler |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Yerel yığının PostgreSQL kabuğunu açar veya tek seferlik SQL çalıştırır. Komut istemcinin çıkış durumunu döndürür. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Yerel yığının Redis kabuğunu açar veya seçili veritabanında bir Redis komutu yürütür. |
| `omnitron infra migrate [app] [--dry-run]` | Çalışma alanı paket geçiş betiklerini bağımlılık sırasıyla çözümler ve çalıştırır. Paketleri incelemek için `--dry-run` kullanın. |
| `omnitron infra reset --yes` | Sahip olunan bağımsız konteynerleri yeniden oluşturur ve mevcut birimlerini yeniden kullanır. |

Aynı ana makinede birden fazla yığın aynı servise sahip olduğunda, sahip yığını açıkça seçin. CLI, proje ve yığın etiketlerini eşleştirir ve incelenen konteyneri ID'ye göre açar. Eksik bir kapsamlı uygulama veritabanı komutu hatayla sonlandırır. Uzak bir yığın için kendi düğümünde bir terminal açın ve komutu orada çalıştırın.

```bash
omnitron infra psql payments --stack sample/dev -c 'SELECT current_database()'
omnitron infra redis-cli --stack sample/dev --db 3 XLEN orders
```

→ Tam referans: [CLI / Altyapı](./cli.md#infrastructure).

## Hata modları {#failure-modes}

| Belirti | Neden | Çözüm |
| ------- | ----- | ----- |
| Uygulama "waiting for infrastructure" durumunda takılı kalıyor | Kritik servis sağlıksız veya zaman aşımına uğruyor | Kontrol etmek için `omnitron infra status`; `startupTimeout` değerini artırın |
| `omnitron infra up` port çakışması bildiriyor | İki yığın aynı port için yarışıyor | Yığın ayarlarında `portOffsets` kullanın |
| Uzlaştırıcı bir konteyneri sürekli yeniden oluşturuyor | İmaj değişmiş ancak önbellek bayat | `docker pull` veya `omnitron infra reset` |
| Uygulamada hayalet ortam değişkenleri | Eski servis bildirimi temizlenmemiş | Hayalet temizleyici otomatik olarak halleder; saklama penceresinden sonra yeniden çalıştırın |
| Sağlık kontrolü geçiyor ancak uygulama bağlanamıyor | Ağ güvenlik duvarı / Docker ağı uyumsuzluğu | Konteynerin doğru ağda olduğunu doğrulayın; `omnitron infra logs <service>` çıktısını kontrol edin |

## Kaçınılması gereken uygulamalar {#anti-patterns}

- **Uygulama kodunda `DATABASE_URL` değerini sabit kodlamak.** Alt sistemin tüm amacı bu değeri enjekte etmektir. `process.env.DATABASE_URL` üzerinden okuyun.
- **Temel servislerde `critical: true` ayarını atlamak.** Bu ayar olmadan uygulama veritabanı hazır olmadan başlar ve sert bir şekilde çöker. Varsayılan değer `true` şeklindedir; olduğu gibi bırakın.
- **Veritabanı ofsetleri olmadan dev ve staging arasında bir `redis` örneğini paylaşmak.** Anahtar uzayları çakışır. `portOffsets` ve `redisDbOffset` kullanın.
- **Bir veritabanını temizlemek için konteyner sıfırlama kullanmak.** Sıfırlama adlandırılmış birimleri korur. İçeriğini değiştirmek için veritabanının kendi gözden geçirilmiş bakım prosedürünü kullanın.
- **Ortam şablonlarına gizli bilgileri düz metin olarak gömmek.** `${secret:X}` şablonunu kullanın; daemon enjeksiyon sırasında şifreyi çözer.
- **Çözümleyiciyi atlayıp Docker compose dosyalarını elle yazmak.** `omnitron.config.ts` dosyasından sapmalar uzlaştırıcıda sürekli çırpınmaya yol açar.

## Sağlama öncesi hazırlık kontrolü {#readiness-before-provisioning}

Bir ortamı başlatmadan önce `omnitron stack diagnose <project> <stack>` komutunu veya **Stacks → Diagnose** seçeneğini kullanın. Bu bir gözlem işlemidir, uygulama kancalarının deneme çalıştırması değildir. Port rezerve etmeden veya yeni bir sahip kaydetmeden, sağlama ile aynı çözümleyiciyi kullanarak yerel altyapı planını çözümler.

Otomatik olarak çıkarılan veritabanı ve bucket gereksinimleri, açık port veya kimlik bilgisi geçersiz kılmalarına rağmen korunur. Aynı konteyner için çakışan bildirimler, ilk uygulamanın belirtimini sessizce seçmek yerine planı reddeder. Geçersiz bir servis ön ayarı, farklı bir eski plana geri dönmek yerine çözümlemeyi başarısızlığa uğratır. Kapsam için [Console hazırlık raporları](./console.md#stacks) bölümüne ve otomasyon için [CLI çıkış kodları](./cli.md#stack-management) bölümüne bakın.

## Ayrıca bakınız {#see-also}

- [Yapılandırma](./configuration.md) — `infrastructure: { ... }` bölümünün bulunduğu yer
- [CLI](./cli.md#infrastructure) — `omnitron infra ...`
- [Servisler referansı](./services-reference.md) — `OmnitronInfra` metotları
- [Mimari](./architecture.md#infrastructure-subsystem) — bu bileşenin mimarideki yeri
