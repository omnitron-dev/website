---
sidebar_position: 8
id: "tr/omnitron/infrastructure"
slug: "/tr/docs/omnitron/infrastructure"
title: "Altyapı"
description: "Postgres / Redis / S3 / özel konteynerlerin bildirimsel olarak sağlanması."
locale: "tr"
canonicalId: "omnitron/infrastructure"
canonicalSha256: "57c167dc2c131654"
---

# Altyapı {#infrastructure}

Omnitron, altyapıyı **uygulamalarınızın bildirimsel bağımlılıkları** olarak ele alır.
Bir uygulama neye ihtiyacı olduğunu bildirir (bir Postgres veritabanı,
bir Redis örneği, özel bir blokzincir arka plan servisi, herhangi bir şey).
Sahip olan yığın eksik servisleri sağlar, bağlantı parametrelerini çözümler ve
bunları uygulama başlangıcında enjekte eder. Bir düğüm tahsisi veya harici olarak yönetilen yığın,
bu servislerin başka bir kopyasını sağlamadan açık bağlantı ayarlarını kullanır.

Yerleşimleri ve bağlamaları incelemek için [topoloji çalışma alanını](./topology.md) kullanın.
Düğümler arası onarım, kaynak duyarlı yerleşim ve veri kurtarma
[kontrol düzlemi tasarımını](./resilient-control-plane.md) izler; tek başına bir konteyner sağlamak
bu garantileri uygulamaz.

`apps/omnitron/src/infrastructure/` konumuna göre doğrulandı:

:::filetree{title="infrastructure/"}
- `infrastructure.service.ts` — orkestratör servisi
- `service-resolver.ts` — yığın başına doğru sağlayıcıyı seçer
- `container-runtime.ts` — Docker sağlayıcısı
- `stack-infra-manager.ts` — yığın bazlı yaşam döngüsü
- `server-registry.ts` — bare-metal bağlantı kayıt defteri
- `config-normalizer.ts` — şema doğrulama
- `host-ingress.service.ts` — paylaşılan ana makine ingress yaşam döngüsü
- `host-ingress-config.ts` — ana makine ağ geçidi yapılandırması
- `infrastructure-gate.ts` — hazırlık bariyeri (bağımlılıklar sağlıklı olana kadar uygulama başlatmayı engeller)
- `phantom-endpoint-janitor.ts` — ölü çözümlemeleri temizler
- `presets/` — yerleşik ön ayarlar (postgres, redis, minio, openresty, tor)
- `runtime/` — sağlayıcı çalışma zamanı sözleşmeleri
- `types.ts` — herkese açık tipler
:::

## İki bildirim katmanı {#two-layers-of-declaration}

| Katman | Ne bildirirsiniz | Nerede |
| ------ | ---------------- | ------ |
| **Ekosistem** | Tüm proje için hangi servislerin var olduğu | `omnitron.config.ts` → `infrastructure: { ... }` |
| **Uygulama** | Bu belirli uygulamanın neye ihtiyacı olduğu | `config/default.json` → `omnitron: { ... }` |

Ekosistem katmanı "şu veritabanlarıyla 5432 portunda Postgres çalıştırıyoruz" der;
uygulama katmanı ise "bu ortam değişkenleriyle `main` veritabanına erişime ihtiyacım var" der.
Çözümleyici ikisini birbirine bağlar.

## Altyapı sahipliği {#infrastructure-ownership}

Bağımlılık keşfi, bir uygulamanın neye ihtiyacı olduğunu yanıtlar. Her
düğüme bu bağımlılığı sağlama veya geçişlerini (migrations) çalıştırma izni vermez. Bir yığının
`infrastructureOwnership` alanı bu sorumluluğu bildirir:

| Mod | Sorumluluk |
| --- | ---------- |
| `stack` (varsayılan) | Yığın, keşfedilen gereksinimleri altyapı bildirimleriyle birleştirir, servisleri sağlar ve geçişlerinin sahibi olur |
| `controller` | Oluşturulan yerel bir düğüm tahsisi, uygulamaları denetleyici tarafından sağlanan bağlantı ayarlarını kullanarak başlatır; `managedOrigin` alanı kaynak projeyi/yığını tanımlar |
| `external` | Yığın, uygulamaları açıkça yapılandırılmış mevcut servislere karşı başlatır; harici bir operatör sağlama ve geçiş işlemlerinin sahibidir |

Oluşturulan tahsisler her iki alanı birlikte içerir:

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
geçişleri yeniden çalıştırmamalıdır. Oluşturulan tahsis, çözümlenmiş uygulama yapılandırmasını
ve açık kaynak bağlamasını korur. Bu, Omnitron'un sağlama ve geçiş
aşamalarını yönetir; uygulama tarafından sahiplenilen başlangıç kancaları yine uygulamanın kendi
yapılandırmasını izler ve aynı sahiplik politikasına uymalıdır.

Sahip olmayan modlar denetleyicinin uzak/küme yığınına değil, yalnızca yerel uygulama tahsislerine uygulanır.
Yığın düzeyindeki altyapı bildirimlerini ve `serviceOverrides` ayarlarını reddederler
ve diğer yığınlara ait ekosistem varsayılanlarını yok sayarlar;
uygulama bağlantılarını açıkça sağlayın. Sahip olan bir yığın,
yalnızca bazı bağımlılıklar harici olduğunda servis bazlı harici geçersiz kılmaları kullanmaya devam edebilir.
Sahiplik tanılamaları bu durumları kullanılamayan bir Docker arka plan servisinden ayırt eder.
Harici hazırlık durumu; uç nokta erişilebilirliği, kimlik bilgileri ve şema uygun kontrollerle
doğrulanana kadar **bilinmiyor** olarak kalır; sağlamayı atlamak, bir veritabanının hazır olduğunun kanıtı değildir.

Bir sahiplik yenilemesi, bir yığın sahip olmaktan çıktığında güncelliğini yitirmiş süreç içi izleyicileri
serbest bırakabilir. Konteynerleri durdurmaz veya kaldırmaz, birimleri değiştirmez ya da geçişleri çalıştırmaz.
`managedOrigin` alanına sahip ancak açık bir sahiplik modu olmayan eski bir tahsis,
taşınana kadar güvenli kapanma (fail closed) uygular. Daha eski, bağlanmamış bir oluşturulan yapılandırma
adından tanımlanamaz; denetlenmiş bir kaynak bağlamasına ve uyumlu bir çalışma zamanına ihtiyaç duyar.
Yeni oluşturucu çalışan düğümleri geriye dönük olarak düzeltmez.

`--keep-infrastructure` ile yapılan bir bakım durdurması da kalıcı bir
koruma politikasını muhafaza eder. Gözden geçirilmiş koruma başlatması, sağlama veya kurulum ve geçişleri
yeniden çalıştırmadan mevcut yerel kaynakları yeniden kontrol eder. Düz başlatmalar
ve otomatik başlatma bu politikayı atlayamaz. Tutulan sürümü devam ettirirken
[koruma başlatması incelemesini](./cli.md#restart-with-preserved-infrastructure) izleyin;
ayrıca gözden geçirilmiş mutabakatı yalnızca bu değişiklikler amaçlandığında seçin.

## Hazırlık durumu zorunlu servis kurulumunu içerir {#readiness-includes-required-service-setup}

Çalışan bir konteyner, başarılı bir yerel sağlık yoklaması ve tamamlanmış servis kurulumu
ayrı gerçeklerdir. Omnitron her üçünü de saklar. `postProvision` içeren bir ön ayar,
altyapı hazır hale gelmeden önce başarıyla tamamlanmalıdır. PostgreSQL veritabanı
oluşturma ve zorunlu eklentiler ile anonim erişimin devre dışı bırakıldığı MinIO kova oluşturma işlemi
zorunlu kurulumlardır. Kısmi başarı, yığının hazır olduğunu bildirmesine izin vermez;
tanılama, başarısız olan bildirimi belirler.

Kurulum durumunu ve nedenini görmek için `omnitron infra status --stack <project>/<stack>` veya
`omnitron stack status <project> <stack>` komutunu kullanın. Console aynı kanıtı
Containers ve yığın altyapısı bölümlerinde gösterir. Docker sağlık sütunu yerel
yoklama sonucu olarak kalır; başarısız bir kurulumun yanında `healthy` diyebilir. `pending` kurulumun
tamamlanmadığı anlamına gelir, `ready` gözlemlenen konteyner nesli için tamamlanmayı onaylar
ve `failed` nedenini içerir. Eksik bir kurulum gözlemi **doğrulanmamış** demektir;
eski bir arka plan servisi veya yalnızca yerel listeleme, kurulumun başarılı olduğunu kanıtlayamaz.
Yerel arka plan servisi kullanılamadığında, kapsamı belirtilmemiş `infra status` yalnızca yerel verileri etiketler.

`--stack` olmadan envanter bu makineyi kapsar. `--stack example/dev` ile
denetleyici herkese açık projeyi ve yığını çözümler, ardından kayıtlı sahiplik etiketlerine göre
yerel konteynerleri seçer. Uzak veya küme yığını için yanıt
düğümlerinden gelir. Sıfır servis bildiren bir düğüm, envanterini bildirmeyen bir düğümden
ayrı olarak tanımlanır. Eksik düğüm bazlı kapsam, sıfır olmayan bir çıkış kodu döndürür ve
yanıt veren düğümlerden gelen satırları korur. Denetleyici istenen yığını çözümleyemezse
komut hatayı bildirir.

Başarısız kurulum, yerel sağlık izin verdiği sürece sınırlı geri çekilme (bounded backoff) ile yeniden denenir.
Bu, aksi takdirde sağlıklı olan bir konteyneri yeniden başlatmaz. Yeni konteyner kimliği, yeniden başlatma
zamanı veya değişen kurulum bildirimleri önceki onayı geçersiz kılar. Arka uç
devri gözlemleri korur; yerel yoklama başarısız bir kurulumu silemez. Eski bir
arka uç, geri alma sonrasında bu yeni kurulum tanılamalarını zorunlu kılmaz.

Özel ön ayar kancaları idempotent olmalı ve herhangi bir zorunlu adım hatasında hata fırlatmalıdır.
PostgreSQL eklentileri seçilen imajda mevcut olmalıdır. MinIO kurulum yeniden denemeleri,
eski bir yapılandırma tarafından oluşturulan bir kova için bile `anonymous=none` ayarını geri yükler. Kurulum hataları
Titan tanılamalarını kullanır ve metni sınırlamadan önce bilinen servis kimlik bilgilerini gizler.
Bir altyapı hazırlık sonucu; uygulama şeması geçişlerini, harici servisleri veya
uçtan uca uygulama sağlığını doğrulamaz; bunların ayrı kontrolleri vardır.

Yerel regresyon kontrolü `node test/runtime/preset-readiness.mjs dist` (derlemeden sonra
`apps/omnitron` içinden), önbelleğe alınmış PostgreSQL ve MinIO ön ayar imajlarını gerektirir.
Yalnızca ağı veya yayınlanmış portu olmayan, sınırlı CPU/bellek ve bellek destekli veriye sahip
özel konteynerler oluşturur ve ardından tam olarak bu konteynerleri kaldırır.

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

- **Ön ayar kısayolu** — `{ preset: 'postgres', config?: {...} }`.
  Ön ayar kayıt defteri tam bir `IServiceRequirement` nesnesine genişletilir.
- **Tam gereksinim** — özel servisler için doğrudan
  `IServiceRequirement` nesnesi.

### Yerleşik ön ayarlar {#built-in-presets}

| Ön ayar | Tür | Varsayılan portlar | Notlar |
| ------- | --- | ------------------ | ------ |
| `postgres` | veritabanı | `5432` | Yapılandırılabilir eklentiler, veritabanları, sürüm |
| `redis` | önbellek | `6379` | Yapılandırılabilir maxmemory politikası |
| `minio` | depolama | `9000` (API), `9001` (konsol) | Kovalar, kota, herkese açık/özel |
| `openresty` | ağ geçidi | `8080` | `configDir` bağlar, çalışırken yeniden yüklenebilir Lua |
| `tor` | arka plan servisi | yapılandırılabilir | Gizli servis desteği |

Ön ayarlar sürümlendirilir: omnitron sürümünü yükseltmek ön ayar
varsayılanlarını değiştirebilir, ancak her proje kendi ekosistem yapılandırmasını sabitler.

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

Geriye dönük uyumluluk için hâlâ çalışır, ancak bundan sonra kanonik biçim
birleşik `services: { ... }` eşlemesidir.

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
ve uygulama bazlı ortam değişkeni enjeksiyonunu üretir.

### Kısayol boole değerleri {#shorthand-booleans}

| Bildirim | Etki |
| -------- | ---- |
| `"database": true` | Paylaşılan Postgres içinde bu uygulama için otomatik olarak bir veritabanı oluşturur; `DATABASE_URL` enjekte eder |
| `"database": { "dialect": "mysql" }` | Lehçe ipucu (ön ayar mimarisi alternatifleri destekler; bugün yalnızca `postgres` yerleşik olarak gelir) |
| `"redis": true` | Paylaşılan Redis konteynerinde otomatik olarak bir Redis DB dizini atar; `REDIS_URL` enjekte eder |
| `"s3": true` | Paylaşılan MinIO üzerinde varsayılan kova (`image` / `docker.image` ile sabitlenmedikçe birlikte gelen MinIO Dockerfile'dan oluşturulur) |
| `"s3": { "bucket": "X", "quota": "10gb" }` | Kotalı adlandırılmış kova |

`database.dedicated` ve `redis.dedicated` gelecekteki uyumluluk için TypeScript arayüzünde mevcuttur ancak çözümleyici tarafından **okunmaz** — bir yığındaki her uygulama tek bir PostgreSQL konteynerini (ayrı veritabanları) ve tek bir Redis konteynerini (ayrı DB dizinleri) paylaşır. Bir uygulama yalıtılmış bir sunucu gerektirdiğinde ayrı bir yığın veya açık bir `serviceOverrides.external` ana makinesi kullanın.

### Özel altyapı {#custom-infrastructure}

Ön ayarların ötesinde altyapıya ihtiyaç duyan uygulamalar için,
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

| Şablon | Şuna çözümlenir |
| ------ | --------------- |
| `${host}` | Sağlayıcı tarafından çözümlenmiş ana makine adı / IP |
| `${port:<name>}` | Adlandırılmış port için çözümlenmiş port |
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

Uygulama başlangıçta doğrudan `SEARCH_URL=http://localhost:9200` ve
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

**Altyapı geçidi** (`infrastructure-gate.ts`), her `critical: true` servis
sağlıklı olana kadar uygulama başlatmayı engeller. Kritik olmayan
servisler en iyi çaba (best-effort) esasına göre çalışır.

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

- `external: { host, ports, secrets?: Record<string, string | SecretRef> }` — sağlamayı devre dışı bırakır,
  mevcut bir sunucuya yönlendirir.
- `docker: { ... }` — Docker yapılandırmasını geçersiz kılar.
- `bareMetal: { ... }` — bare-metal yapılandırmasını geçersiz kılar.
- `startupTimeout?: number` — başlangıç hazırlık son süresini (ms) geçersiz kılar.
- `disabled: true` — bu yığın için bu servisi tamamen atlar.

Geçersiz kılmalar `<appName>/<serviceName>` anahtarları kullanılarak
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
3. Bildirilen portlar, birimler (volume) ve ortam değişkenleriyle konteyneri başlatır.
4. Sağlıklı duruma gelene (veya `startupTimeout` süresine ulaşana) kadar Docker'ın sağlık kontrolünü (healthcheck) sorgular.
5. `ContainerState` bilgisini çözümleyiciye (resolver) bildirir.

Konteyner yaşam döngüsü uzlaştırılır — sağlayıcı, bildirilen servislerin çalışan konteynerlerle eşleştiğini periyodik olarak doğrular. Sapma gösteren konteynerler yeniden başlatılır; sahipsiz kalanlar kaldırılır.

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

`volumes` alanının bir dizi değil, bir **eşlem** (`name → path | spec`) olduğuna ve konteyner ortam değişkenlerinin `env` değil `environment` olarak adlandırıldığına dikkat edin. `privileged` / `capabilities` alanı yoktur.

### Konteyner kaynak sınırları {#container-resource-limits}

`docker.resources`, aynı ayırıcı (allocator) aracılığıyla servis konteynerlerine ve Docker uygulamalarına uygulanır:

```typescript
resources: {
  memory: '512m',
  memoryReservation: '256m',
  cpus: 0.5,
  shmSize: '64m',
}
```

Bellek boyutları Docker'ın ikili birimlerini kullanır. Pozitif bir RAM sınırı veya rezervasyonu en az 6 MiB olmalıdır; bir rezervasyon sıfır olmayan bir üst sınırı (hard limit) aşamaz. Rezervasyon bir üst sınır değil, esnek bir hedeftir. Sıfır bellek veya CPU değeri o sınırı kaldırır; takas (swap) alanını yapılandırmaz. CPU değerleri sonlu, negatif olmayan ve nano CPU cinsinden tam olarak temsil edilebilir olmalıdır. Sıfır paylaşımlı bellek boyutu Docker'ın varsayılanını seçer. Üst düzey `docker.shmSize`, mevcut olduğunda `docker.resources.shmSize` değerini geçersiz kılar.

Doğrulama; ağlar, birimler veya konteynerler oluşturulmadan önce çalışır. Oluşturma sonrasında Omnitron, CPU kotası geçersiz kılmaları da dahil olmak üzere gerçek Docker `HostConfig` yapılandırmasını denetler; yalnızca hedeflenen belirtim etiketi, sınırların uygulandığının kanıtı değildir. Aynı gözlem, altyapı uzlaştırmasına (reconciliation) ve devir benimsenmesine (handoff adoption) de katılır.

**Mevcut dağıtımlar:** önceki sürümler kaynak bildirimlerini Docker'a iletmeden tutabiliyordu. Uzlaştırma artık durum bilgisi tutan (stateful) servisler dahil bu konteynerlerin yeniden oluşturulması gerektiğini bildirir. Bakım penceresinden önce planı, adlandırılmış birimleri, imaj sabitlemelerini (pin) ve gerçek sınırları inceleyin. Arka uç devri (backend handoff), uyumsuz altyapıyı sessizce kabul etmek yerine reddetmelidir; yeniden oluşturma gerektiğinde yeni konteyner kimlikleri beklenir. Mevcut adlandırılmış birimler yeniden kullanılır, ancak konteyner değiştirme servisi kesintiye uğratır.

### `IVolumeMount` {#ivolumemount}

```typescript
interface IVolumeMount {
  source:    string;     // host path (bind mount) or named volume
  target:    string;     // path inside the container
  readonly?: boolean;
}
```

Adlandırılmış birimler talep üzerine oluşturulur ve konteyner yeniden başlatmalarında korunur. Bağlama noktaları (bind mounts) ise ana makine (host) yollarından birebir okur.

## Bare-metal sağlayıcısı {#bare-metal-provider}

`prod` yığınları (veya Docker istemediğiniz herhangi bir yer) için bare-metal sağlama ipuçları bildirin. Bunlar Omnitron'a servisi hedef ana makinede nasıl kuracağını, bulacağını ve doğrulayacağını söyler:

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

Yönetmediğiniz harici bir ana makine için, `external: { host, ports }` içeren bir yığın `serviceOverride` yapılandırmasını tercih edin (aşağıya bakın) — bu, sağlamayı devre dışı bırakır ve yalnızca bağlantıyı kurar.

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

Burada bir servis keşfi katmanı yoktur (`consul` / `k8s` sağlayıcısı bulunmaz) — bare-metal yapılandırması kurulumu ve disk üzerindeki düzeni tanımlar. Canlı harici uç noktalar `serviceOverrides.external` üzerinden bağlanır.

### Ana makine paketlerini izleme {#tracking-host-packages}

Ana makine bağımlılıklarını, onları tüketen bare-metal varyantı altında bildirin. Örneğin, bir sistem Tor proxy'si kullanan servis, ana makine dağıtımının kararlı (stable) sürümünü izleyebilir.

```json
{
  "apt": {
    "latest": ["tor", "tor-geoipdb"],
    "repository": "https://deb.torproject.org/torproject.org"
  }
}
```

İsteğe bağlı HTTPS deposu `<VERSION_CODENAME>/main` ikili kanalını seçer. Bunu düğümde kapsamı belirlenmiş bir `Signed-By` anahtarıyla yapılandırın. Depo belirtilmezse, aday sürümü ana makinenin APT ilkesi seçer. `Requires=tor@default.service` gibi bir systemd bağımlılığı servisleri sıralar ve paket sürümü kısıtlaması taşımaz.

`omnitron infra inspect <project>/<stack>` yerel dizinleri okur ve kurulu ve aday sürümleri, paket bekletmelerini (hold) ve kaynak uyuşmazlıklarını bildirir. Yöneticiler aynı kanıtları Console'da **Stacks → Diagnose → Inspect hosts** altında okuyabilir. Yığın sağlama (provisioning), sürümleri çözümlemeden önce paket listelerini ayrıcalıksız, özel bir `0700` APT durum dizininde yeniler. Önizleme, yeni geçişli (transitive) bağımlılıkları listeler. Sağlama işlemi seçimi tekrar denetler ve kaldırmaları, sürüm düşürmeleri, diğer kurulu paketlerdeki değişiklikleri veya değişen bir bağımlılık kümesini reddeder. Paket bakımcı betikleri servisleri yeniden başlatabilir; bu nedenle canlı bir yükseltmeyi bir bakım penceresinde inceleyin. Paket denetimleri inceleme ve sağlama sırasında çalışır. Dağıtımlar arasında güncellemelere ihtiyacınız olduğunda ana makinede zamanlanmış yama bakımı yapılandırın.

Dağıtım paketleri yerine doğrulanmış arşivler olarak sunulan bare-metal servisler için `binaryRelease` (`name`, `version`, `executables` ve `url`, `sha256` ile isteğe bağlı `directory` içeren mimari başına `archives[arch]`) bildirin. Sağlama işlemi arşiv özetini (digest) doğrular ve çalıştırılabilir dosyaları ana makinenin Python 3.9+ doğrulayıcısını kullanarak `/opt/omnitron/binaries/<name>/<version>` altına çıkarır.

Docker `tor` ön ayarının ayrı bir paket yaşam döngüsü vardır. Alpine 3.24 giriş noktası, konteynerde zaten kurulu bir paket bulunduğu durumlar da dahil olmak üzere, başlangıçta Tor'u kararlı daldan çözümler. Çalışan süreçler yeniden başlatılana kadar mevcut ikili dosyalarını korur. Sistem proxy'sini ve onion ağ geçidini bağımsız olarak inceleyin.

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

Sağlık durumu (health), yalnızca konteyner `running` durumundayken güncel bir Docker yoklamasıdır (probe). Durdurulmuş, duraklatılmış veya yeniden başlatılan bir konteyner, yaşam döngüsü durumunu ve `health: none` değerini bildirir; Docker'ın önceki çalışmasından kaydedilen yoklaması güncel bir karar olarak yeniden kullanılmaz. `startedAt` ve `healthCheck` (`{ completedAt, exitCode }`), `IStackInfraStatus['services'][name]` üzerinde yalnızca konteyner `running` durumundayken, `exitCode` güvenli bir tam sayı olduğunda ve nanosaniye duyarlıklı karşılaştırma `completedAt >= startedAt` koşulunu doğruladığında doldurulur — önceki bir konteyner örneğinden gelen yoklamalar aynı milisaniye içinde olsalar bile atılır. `healthCheck`, tamamlanan son yerel yoklama için tanılama meta verisidir (genel `health` alanından farklıdır ve daha yeni bir yoklama tamamlanmadığı sürece sorgulamalar arasında tekrarlanabilir). Koruma kabulü (preservation admission) ve `doctor` (`infra.health-probe`), güncel yerel yoklamaları zorunlu kılar: mevcut `(containerId, startedAt)` için tamamlanan en son yoklama eksik, bayat (varsayılan olarak 60 saniyeden veya `interval + timeout` süresinden eski) veya başarısız (`exitCode !== 0` veya `failingStreak > 0`) ise Docker'ın genel `healthy` dizesi artık yeterli değildir; koruma ön kontrolü `probe-unverified` ile engelleme yapar. Çıkış hataları, OOM sonlandırmaları (kill) ve nedenleri `error` içinde erişilebilir kalır. Aynı okuma CLI, Console (**Not ready**) ve topolojiyi besler.

Yerel bir Docker arka plan programı (daemon) yeniden başlatıldıktan sonra, `255` çıkış koduyla sonlanan tutulan `always`/`unless-stopped` konteynerler, bir kardeş konteyner iki dakika içinde yeniden başlatıldığında otomatik olarak kurtarılır ve yeniden yüklenen bir checkout ağ geçidi, bağlı ağaçlarını ve Lua baytlarını yeni işçilere (worker) karşı doğrular (eski arka uçları bağlamak için `omnitron stack revalidate --checkout-restart` veya `xec update revalidate` kullanın).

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

### Değiştirilen bildirimlerin uygulanması {#applying-changed-declarations}

Bir projenin yapılandırması yeniden okunduktan sonra, durdurulmuş veya başarısız olmuş
yığınını (stack) başlatmak mevcut altyapı bildirimini yeniden çözümler. Yerel yönetici ve
alıcı düğüm (node) bu planı aynı sağlama (provisioning) yolu üzerinden uygular. Mevcut bir
gözlemci (observer) yeniden kullanılır; ilk bildirimi kalıcı bir önbellek değildir. Halihazırda
çalışan bir yığını başlatmak idempotent kalır ve yapılandırma değişikliklerini dağıtmaz.

Değiştirilen bir imaj, ortam değişkeni, bağlama (mount), komut veya yerel sağlık kontrolü
normal belirtim (specification) uzlaştırmasından geçer. Yalnızca etkilenen konteynerler yeniden oluşturulur;
değişmeyen servisler yerel kimliklerini korur. Adlandırılmış birimler (named volumes) yerinde kalır.
Veritabanı veya bucket kurulumunu değiştirmek, konteyner belirtimi değişmese bile önceki
hazırlık (readiness) sonucunu geçersiz kılar ve zorunlu kurulumun yeniden başarılı olması gerekir.
Konteyner değiştirme işlemi etkilenen servisi kesintiye uğratabilir: değiştirilmiş bir bildirimi
uygulamadan önce bu kesintiyi planlayın ve veri/şema uyumluluğunu doğrulayın.

Önceki tanım değiştirilmeden önce adayın tamamı çözümlenir.
Önceki sağlık taramaları, yerel uzlaştırma ve uç nokta temizliği ilk olarak boşaltılır (drain).
Eşzamanlı sağlama, durdurma, sahiplik yenileme veya backend devri, aynı yığın için çakışan bir
işlemi sessizce onaylayamaz. Başarısız bir yeniden deneme, tanılama ve yeniden deneme için
gözlemciyi ve kabul edilen istenen durumu (desired state) korur. Geçersiz çözümleme
önceki tanımı bozulmadan bırakır.

Bir bildirimi kaldırmak gözlemcisini serbest bırakır; o konteyneri veya verilerini
**silmez**. Açıkça kaldırma işlemi, yığına ait kaynaklar için hâlâ olağan gözden geçirilmiş
durdurma yolunu gerektirir. Yalnızca izlemeye yönelik sahiplik yenilemesi de ayrı kalır:
korunan bir konteynerin belirtimini değiştiremez.

Derleme sonrasında yerel yeniden yapılandırmayı, idempotent yeniden denemeyi ve korunan bir
birim işaretçisiyle (volume sentinel) gözden geçirilmiş durdurma/başlatmayı denemek için
`apps/omnitron` dizininden `node test/runtime/stack-infrastructure-reconfiguration.mjs dist receipt.json`
komutunu çalıştırın. Test düzeneği önbelleğe alınmış `alpine:3.24` imajından iki izole
konteyner kullanır, hiçbir port yayımlamaz ve doğrulama sonrasında yalnızca kendi
konteynerlerini ve geçici birimini kaldırır.

### Durdurduğunuz bir konteyner geri gelir {#a-container-you-stopped-comes-back}

Operatörlerin ilk karşılaştığı dal budur ve başka bir şeyle karıştırmak kolaydır.
**Bildirilmiş ancak çalışmayan bir servis bir döngü (tick) içinde yeniden başlatılır**
— durdurduktan en fazla 30 saniye sonra `docker stop` geri alınmış gibi görünür.
Daemon `Service not running — auto-restarting` günlüğünü yazar.

Altyapıya karşı bir kesintiyi yeniden üretmeye çalışmadan önce şunu bilmekte fayda vardır:
`docker stop sample-dev-redis` servisi kapalı tutmak yerine yalnızca bir sonraki uzlaştırma
döngüsüne kadar sürer. Konteynerin kendi `RestartCount` değeri `0` olarak kalır — bunu
Docker yapmamıştır — ancak `StartedAt` değişir; bu durumu bir Docker yeniden başlatma
politikasından bu şekilde ayırt edebilirsiniz. Bir servisi kapalı tutmak için onu
`omnitron infra down` üzerinden durdurun (bu, uzlaştırıcının düzelteceği bir sapma değil,
bildirilmiş bir niyettir) veya daemon tarafından yönetilmeyen tek kullanımlık bir konteyner çalıştırın.

### Denemeyi ne zaman bırakır {#when-it-stops-trying}

Başarısız bir yeniden başlatma üstel geri çekilmeye (exponential backoff) girer: 30 saniyeden
başlar ve 15 dakikalık bir üst sınıra kadar iki katına çıkar. Çalışan **sağlıksız (unhealthy)**
bir konteynerin kurtarılması aynı gecikmeyi kullanır ve yeni konteyneri henüz sağlıklı hale
gelmemiş başarılı bir oluşturma işlemi de dahil olmak üzere her yeniden oluşturma girişimini sayar.
`starting`, bilinmeyen sağlık durumu ve başarılı bir oluşturma çağrısı kurtarmayı sağlamış sayılmaz.
Başarısız olmuş zorunlu bir kurulumu bulunmayan ve `healthy` olarak gözlemlenen (veya yerel
prob bildirmeyen) çalışan bir konteyner gecikmeyi temizler. Geri çekilme, daemon'ın tanılama
günlüğünde görünür kalır.

Sağlıksız durumdan kurtarma aşağıdakilerin tümünü gerektirir:

- Aynı tam konteyner kimliği ve `StartedAt` değeri için tamamlanmış, başarısız farklı
  Docker probları; önbelleğe alınmış tek bir sonucu yeniden okumak başka bir başarısızlık olarak sayılmaz.
- Bu sağlıksız örneğin (incarnation) ilk geçerli gözleminden bu yana en az 60 saniye
  geçmiş olması ve bu sürenin sonunda veya sonrasında yeni bir başarısızlık görülmesi.
- 60 saniyeden eski olmayan, gelecek tarihli veya mevcut konteyner başlangıcından öncesine
  ait olmayan bir son prob. Eksik veya geçersiz yerel kanıt, konteyneri yerinde bırakır ve
  kurtarmanın neden beklediğini günlüğe yazar.
- Süresi dolmuş bir yeniden deneme gecikmesi ve kaldırmadan hemen önce yapılan taze bir
  yerel inceleme. Kurtarılan, yeniden başlatılan veya değiştirilen bir konteyner bu kararı iptal eder.

Docker'ın kendi `restarting` durumu yerel yeniden başlatma politikasına bırakılır. Otomatik
sağlık kurtarma ve olağan sağlama işlemleri aynı konteyner başına mutasyon kilidini kullanır
ve izleme sahipliği devredilmeden önce her ikisi de boşaltılır (drain). Yalnızca eşleşen
Omnitron tahsis (allocation) etiketlerine sahip tam yerel kimlik kaldırılabilir. Prob komut
çıktısı `healthCheck` dışına çıkarılır; üstveri yalnızca tamamlanma zamanını ve çıkış kodunu
içerir, böylece komut çıktısı bu tanılama alanı üzerinden sızamaz.

Backend devri yerel başarısızlık kanıtlarını ve yeniden deneme gecikmelerini korur. Daha eski
bir anlık görüntüyü (snapshot) içe aktarmak yeni bir onay penceresi başlatır: geçmiş yoklama
sayıları farklı başarısızlıkları kanıtlayamaz. Daha eski bir backend sürümüne geri alma (rollback)
o sürümün kurtarma politikasını geri yükler; daha yeni güvenlik güvencelerini korumaz.

Docker'ın gerçek prob zaman damgalarını ve geçen tolerans süresini doğrulamak için derleme
sonrasında `apps/omnitron` dizininden `node test/runtime/native-health-recovery.mjs dist`
komutunu çalıştırın. Bu test, 0,25 CPU, 32 MiB bellek ile ağ, port veya birim olmadan tek bir
tek kullanımlık konteynerde önbelleğe alınmış bir `alpine:3.24` imajı kullanır. En az 60 saniye
boyunca gerçek başarısızlığı ve kurtarmayı gözlemler, ardından yalnızca kendi konteynerini kaldırır.

## Hayalet uç nokta temizleyicisi {#phantom-endpoint-janitor}

Çöken veya kaldırılan uygulamalar durum deposunda (state store) bayat ortam değişkeni
enjeksiyonları bırakır. Hayalet temizleyici (phantom janitor) bunları temizler:

- Yalnızca kaldırılmış uygulamalar tarafından referans verilen uç noktalar → hayalet (phantom) olarak işaretlenir.
- Saklama penceresinden (retention window) daha eski olan hayalet uç noktalar durum
  deposundan silinir.
- Alttaki Docker konteynerleri açıkça talep edilmedikçe kaldırılmaz (operatör verileri
  saklamak isteyebilir).

## Altyapıda gizli veriler {#secrets-in-infrastructure}

Servis başına `secrets` üzerinden bildirilir:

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

`:` işaretinden önceki dize, şablonlarda kullanılan mantıksal addır;
`{ secret: 'X' }` ise daemon'ın şifrelenmiş gizli veri deposundaki
(`omnitron secret set X ...`) bir anahtara karşılık gelir. Gizli veriler
**enjeksiyon zamanında** çözümlenir — asla diske yazılmaz.

## Servis başına sağlık kontrolleri {#health-checks-per-service}

Sağlık kontrolü, iç içe geçmiş prob bloklarından oluşan bir küme değil,
ayrıştırılmış (discriminated) tek bir `{ type, target }` çiftidir:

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
    auth?: { type?: 'digest' | 'basic'; user: string; password: string } | { type: 'cookie'; file: string };
    report?: string[];               // fields surfaced by `omnitron infra inspect`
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

Dört prob türü vardır — `http`, `tcp`, `command` ve `jsonrpc` (JSON-RPC 2.0
daemon'ları ve RPC düğümleri için). Altyapı kapısı (infrastructure gate), bağımlı
uygulamalar için başlatma kapısını ne zaman açacağına karar vermek üzere bunları kullanır.

### Sınırlandırılmış JSON-RPC probları ve özel prob hesapları {#bounded-jsonrpc-probes}

Siz `boundedProbe: true` seçeneğini etkinleştirmediğiniz sürece JSON-RPC sağlık
kontrolleri mevcut `CMD-SHELL` komutunu ve `containerSpecHash` değerini korur (açık
bir `docker.healthCheck` her zaman önceliklidir). `boundedProbe` ayarını açıp kapatmak
değişmez Docker sağlık kontrolünü değiştirir ve her iki yönde de gözden geçirilmiş
konteyner değişimi gerektirir (`--infrastructure preserve` belirtim uyuşmazlıklarını reddeder):

- **Bütçelenmiş zaman aşımları ve güvenli `curl` bayrakları:** Dış Docker `timeout >= 2ms`
  değerini gerektirir (varsayılan `'10s'`). Omnitron toplam aktarım süresini Docker zaman
  aşımının %80'i, bağlantı zaman aşımını ise bunun yarısı ve en fazla `2s` olacak şekilde
  bütçeler (en az `1ms`; örn. `10s` → `2s` bağlantı, `8s` `--max-time`) ve
  `curl -q -sf --globoff --noproxy '*'` komutunu çalıştırır (`.curlrc`, proxy'ler ve URL
  globbing devre dışı bırakılır). `requireResult` olmadan dış kabuğu `exec curl ... --output /dev/null`
  ile değiştirir.
- **Katı JSON-RPC 2.0 doğrulaması (`requireResult: true`):** Konteyner içinde
  `boundedProbe: true`, `curl` 8.4+ ve `jq` gerektirir. Yanıt boyutunu
  `--max-filesize 65536` (64 KiB) ile sınırlar ve curl çıkış kodunun `0`, HTTP durumunun
  `200` olduğunu ve tek bir JSON-RPC 2.0 nesnesi döndüğünü (`jsonrpc == "2.0"`,
  `id == "health"`, `error` alanı yok, `has("result")`, `.result != null` — `false` ve
  `0` geçerlidir — ve sonlu sayılar) doğrular. Eksik `jq` probu başarısız kılar; prob
  çıktısının sızmaması için yanıt gövdesi ve ayrıştırma hataları atılır.
- **Kasa üzerinden sağlanan prob kimlik bilgileri (`probeNetrcFile` / `probeNetrcAuth`):**
  Kimlik bilgilerini
  [`omnitron secret sync-probe-netrc <name> --key <key>`](./cli.md#secrets-encrypted-at-rest)
  ile sağlayın veya döndürün; bu komut `$OMNITRON_HOME/probe-netrc/<name>/health.netrc`
  dosyasını (`0700` dizini içinde `0600` izinleriyle) yazar. `docker.volumes` içinde
  **üst dizini** salt okunur olarak bağlayın (`readonly: true`; atomik döndürmeler sırasında
  eski inode'u sabitleyen doğrudan dosya bağlamasını asla kullanmayın), ardından
  `probeNetrcFile: "<mountTarget>/health.netrc"`, `probeNetrcAuth: "basic" | "digest"`,
  `boundedProbe: true` ayarlarını yapın ve satır içi `auth` alanını çıkarın. Çerezle
  (cookie) kimlik doğrulaması yapan daemon'lar özel bir `command` veya `docker.healthCheck` gerektirir.

## API ağ geçidi entegrasyonu {#api-gateway-integration}

`gateway` yapılandırıldığında (ön tanımlı veya özel), Omnitron `configDir`
dizininizden ve otomatik oluşturulan upstream eşlemelerinden (`gateway-render.ts` ve
`presets/gateway-openresty.ts` tarafından işlenen) bir OpenResty yapılandırması oluşturur.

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

Bu, uygulama sürecinizin port değiştirebileceği ve operatör tarafından yazılan
nginx yapılandırmasının değişmeyeceği anlamına gelir — oluşturulan upstream eşlemesi
her zaman geçerli konumu işaret eder. Yerel Unix domain soketlerine yönlendirirken
`GATEWAY_UPSTREAM_TRANSPORT=unix` ayarlayın; Omnitron koşullu ana makine TCP güvenlik
duvarı kurallarını yalnızca TCP upstream'leri gerektirdiğinde açar.

## Ana makine sahipli genel ingress {#host-owned-public-ingress}

Çok kiracılı üretim Linux ana makineleri için `OmnitronInfra`, uygulama yığınlarından ve daemon yeniden başlatmalarından bağımsız olarak tek bir genel OpenResty konteynerine sahip olur. Bu konteyner özel `omnitron.host-ingress.*` etiketlerini taşır ve yığın sökümlerinin ya da sıradan `infra down` işlemlerinin onu asla seçmemesi için `omnitron.managed`, proje ve yığın etiketlerini kasıtlı olarak hariç tutar. Durum ve özel değişmez sertifika anlık görüntüleri `~/.omnitron/host-ingress` içinde tutulur (kısıtlayıcı izinlerle yedekleyin); yayınlama işlemi, `@sha256:...` özetiyle sabitlenmiş bir imaja karşı `--pull never`, bir Linux `flock` kilidi ve sınırlandırılmış konteyner limitleri (`1` worker, `1` CPU, `256 MiB` RAM, `64` PID, `64 MiB` tmpfs) kullanır.

Ana makineyi bir kez yapılandırın (yapılandırmadan sonra ayarlar değişmez; kontrol dinleyicisi yalnızca `127.0.0.1` adresine bağlanır):

```bash
omnitron --json infra ingress configure host.json
```

`host.json` dosyası `image` (`openresty/openresty@sha256:...`), `httpPort`, `httpsPort`, `controlPort`, `certificateRoot` ve `proxyPolicy` (`{ "mode": "cloudflare-only", "trustedCidrs": [...], "allowLoopbackProbes": false }` veya `{ "mode": "direct", "trustedCidrs": [] }`) alanlarını belirtir. Bilinmeyen HTTP ana makineleri ve bilinmeyen TLS SNI istekleri reddedilir.

Uygulamalar rotaları, tam `(project, stack, app)` sahip demetiyle anahtarlanan karşılaştır-ve-değiştir (compare-and-swap) nesilleri üzerinden yayınlar (`expectedGeneration: null` yalnızca ilk yayınlamada kullanılır; upstream'ler değişmez `127.0.0.1` veya `::1` ile sınırlandırılmıştır; `maxBodyBytes` varsayılan olarak `16 MiB` değerindedir ve `1–128 MiB` sınırlarına tabidir):

| Komut | Etki |
| ------- | ------ |
| `omnitron --json infra ingress status` | Salt okunur durum: `generation`, `observedGeneration`, `applications`, `ownerRevisions`, `recoveryPending` |
| `omnitron --json infra ingress check <manifest>` | Salt okunur kabul denetimi (sahiplik, ayrılmış portlar, şema, sertifika SAN/anahtar eşleşmesi; `nativeConfigValidated: false` bildirir) |
| `omnitron --json infra ingress validate <manifest>` | `current` değiştirilmeden değişmez hazırlama + gerçek `nginx -t` doğrulaması (`nativeConfigValidated: true`, `ownerRevision` döndürür) |
| `omnitron --json infra ingress apply <manifest>` | Atomik sembolik bağ yayınlama + loopback nesil onayı (`preparedOwnerRevision` ve başlangıçtaki eski `takeover` geçişini destekler) |
| `omnitron --json infra ingress remove <manifest>` | Diğer kiracıları koruyarak tek bir `(project, stack, app)` sahibini kaldırır |
| `omnitron --json infra ingress restore <manifest>` | Diğer kiracıları etkilemeden, `expectedGeneration` + `expectedOwnerRevision` koruması altında bir sahibi `fromGeneration` nesline geri alır |
| `omnitron --json infra ingress rollback-takeover <manifest>` | İkinci bir kiracı katılmadan önce başlangıçtaki 1. sıra eski kaynak devrini geri alır |
| `omnitron --json infra ingress recover` | Bir çökme sonrasında kesintiye uğramış bir yayınlama veya devralma günlüğünü tamamlar ya da geri alır |

Bir dağıtım sırasında diğer kiracıları rahatsız etmeden tek bir kiracıyı bakıma almak için alan adlarını, TLS ayarlarını ve `reservedPorts` değerlerini koruyun ve konumlarını `[{ "path": "/", "deny": 503 }]` ile değiştirin (`503`, `Retry-After: 60`, `Cache-Control: no-store` sunar). Uygulama sahipli bir ana makine ağı (host-network) kaynağından ilk geçiş için ilk `validate`/`apply` çağrısında bir `takeover` tanımlayıcısı (`containerId`, `containerName`, `expectedLabels` ve sabitlenmiş yaprak DER `certificateSha256` yoklaması) sağlayın; `stack start --infrastructure preserve --dry-run`, doğrulanan öncülü `retainedIngress` altında izler. Tam bir `stack stop` işlemi artık rotaları geri çekildikten sonra orijinal projeyi kaldırmayı tamamlayabilir; sonraki hizmet veren nesli, etkin ana makine vekilini ve emekliye ayrılmış öncül kimliğini doğrularken tamamlanmamış bir durdurma sırasında otomatik yeniden oluşturmayı engeller. Bkz. [HOST-INGRESS.md](https://github.com/omnitron-dev/omni/blob/v0.4.47/apps/omnitron/HOST-INGRESS.md).

## Depolama kökleri ve toplu rezervasyonlar {#storage-roots-and-batch-reservations}

Yerel birimleri veya MinIO nesne depolamasını büyüten uzun süreli işler, boş disk alanı için yarışmak yerine denetleyici sahipli SQLite rezervasyonları üzerinden kapasite koordinasyonu sağlayabilir. VM imajları, destekleyici depolama ve geçici (scratch) dizinler için örneğe özel dosya sistemi kimliklerini (`device` + `inode`) `omnitron storage roots [--vm <path>] [--backing <path>] [--scratch <path>] [--native] (--check | --review <digest>)` komutuyla kaydedin (başlangıç değerleri `OMNITRON_STORAGE_VM_ROOT`, `OMNITRON_STORAGE_BACKING_ROOT` ve `OMNITRON_STORAGE_SCRATCH_ROOT` üzerinden beslenebilir; `SavedDaemonConfig.storageRoots` altında kalıcı olarak saklanır ve RPC daemon ayarlarında asla dışa açılmaz). Sanal depolama köklerinin yapılandırıldığı yönetilen bir ana daemon üzerinde, bu aynı kökler [denetleyici metrikleri rezerv korumasını](./observability.md#metric-persistence-and-confirmation) da etkinleştirir.

Paylaşılan kabul ve bütçe yardımcılarını iki genel alt yol dışa aktarır:

- **`@omnitron-dev/omnitron/storage-batch`** (`runStorageBatch`,
  `bindStorageJob`, `openStorageJournal`, `StorageJournalFullError` ile
  `StorageDeclineOptions`, `StorageRecoveryOptions`, `StorageJobKey`,
  `StorageRecovery` tipleri) — paylaşılan cihazlar, bağlama noktası (mount) başına limitler ve VM/destekleyici/geçici (scratch) kökleri genelinde tepe büyümeyi rezerve eder (`minio-data` üzerinde `2x` büyümeyi hesaba katar), her toplu işi taze bir gözleme karşı gönderir (`OmnitronInfra.observeStorage`, `reserveStorage`, `submitStorage`, `settleStorage`) ve bekleyen biletleri denetleyici yeniden başlatmaları boyunca korur. Kapasiteyi serbest bırakmadan önce `submitStorage`/`settleStorage` üzerinde birebir bilet eşitliği ile geçerli sahip ve topolojiyle eşleşen taze bir yazma sonrası gözlem (`settleStorage({ ticket, outcome, snapshot })`) zorunlu kılmak için `StorageBatch` üzerinde `observedSettlement: true` geçin (eski bir denetleyici döndürülen kiralama kaydında `observedSettlement: true` alanını atlarsa `runStorageBatch`, korumasız bir yazmaya geri düşmek yerine gönderilmemiş rezervasyonu iptal eder ve `{ state: 'reconcile', batch }` döndürür). Sürümlü toplu işler `reserveStorage` çağrısında 64 onaltılık karakterlik `jobVersion` ve `withdrawalDigest` gönderir (`withdrawalDigest` ayarlandığında `snapshot.readyDecline === true` gerektirir) ve talep/yürütme veya uzlaşma öncesinde hem `reserveStorage` hem de `submitStorage` sonrasında `storageStatus` üzerinden `outstandingVersionDigest`, `withdrawalDigest` ve `outstandingTopology` değerlerini doğrular. Çalışma zamanı yeniden başlatma hazırlığı, geri alma bekletmesi veya arka uç devri öncesinde `OmnitronDaemon`, `StorageAdmission.assertDrained()` çağrısı yapar ve herhangi bir depolama bekletmesi uzlaştırılmamışken devri reddeder. Kayıp bir yanıttan sonra yeniden uzlaşma veya gönderim yapmadan önce `OmnitronInfra.storageStatus` üzerinden mutabakat sağlayın.
- **`@omnitron-dev/omnitron/runtime-space`** (`runtimeReserveBytes`,
  `minioHeadroom`, `storageMargin`) — dosya sistemi başına rezervi (1–8 GiB aralığına sıkıştırılmış 1/64 kapasite) ve MinIO yazma payını (boyutu bilinmeyen parçalar için %1 taban artı 1 GiB veya boyutu bilinen parçalar için `2x`) hesaplar. Console'daki **Containers → Check space** ve `omnitron doctor --volumes-only` aynı güvenlik paylarını okur.

### Güvenilir depolama işleri ve sınırlı yerel günlük {#trusted-storage-jobs}

İşçi çökmelerinden çift yürütme yapmadan veya rezerve edilmiş kapasiteyi erken serbest bırakmadan sağ çıkması gereken güvenilir zamanlayıcılar için `openStorageJournal` ile `bindStorageJob` işlevlerini eşleştirin (bkz. [storage-jobs.md](https://github.com/omnitron-dev/omni/blob/v0.4.47/apps/omnitron/docs/storage-jobs.md)):

- **İlke sabitleme (`StorageJobPolicy`)**: `project`, `stack`, `job`, `expectedOwner`, en fazla `32` benzersiz `(service, role)` hedefi (`role` değeri `'postgres-data' | 'postgres-wal' | 'minio-data'` içinde, 64 onaltılık karakterlik `containerId`, `startedAt`, mutlak `mount`, pozitif `maxBytes`) ve isteğe bağlı `maxScratchBytes` değerlerini sabitler. Her `'postgres-data'` sabitlemesi aynı `service` için eşleşen bir `'postgres-wal'` sabitlemesi gerektirir (ve tersi de geçerlidir).
- **Çalışma zamanı ve dosya sistemi değişmezleri (`openStorageJournal`)**: `node:sqlite` modülünü tembel (lazy) olarak yükler ve **`enableDefensive` ile `StatementSync.prototype.iterate` özelliklerine sahip POSIX + `node:sqlite`** gerektirir (test edilen temel sürüm: **Node.js 24.13.0**). Günlük yolu, `process.getuid()` tarafından sahiplenilen `0700` izinli bir dizin içinde sembolik bağ içermeyen kanonik bir yol olmalı; `0600` izinli tek bağlantılı bir dosyaya (`umask 077` önerilir) ve SQLite dışında saklanan (`close()` sırasında sıfırlanan) kararlı 32 baytlık bir `integrityKey` anahtarına sahip olmalıdır. Sağlama (provisioning) sırasında `create: true` seçeneğini **bir kez** geçin ve normal başlatmalarda bu seçeneği hariç tutun. Tüm üst veriler ve yuva başına kayıtlar sabit genişlikte doldurulur ve HMAC-SHA256 ile mühürlenir; böylece sonlandırıcı güncellemeler kapasite sınırında veritabanını asla büyütmez ve diskte hiçbir düz metin iş kimliği, sahip, bağlama noktası (mount) veya özet yer almaz.
- **Sınırlı kapasite (`StorageJournalFullError`)**: `maxEntries` varsayılan olarak `1024` ömür boyu kimliktir (uzlaştırılmış ve geri alınmış girdiler dahil). `store.capacity()` çağrısı `{ limit, used, remaining, maxDatabaseBytes, settlementReserveBytes, quotaBytes }` döndürür — `maxEntries = 1024` değerinde `maxDatabaseBytes` `8.25 MiB` (`(maxEntries + 32) * 8192`), `settlementReserveBytes` `17.5 MiB` (`2 * maxDatabaseBytes + 1 MiB`) ve `quotaBytes` `25.75 MiB` olur. Kimlik bütçesinin veya dosya sistemi kotasının tükenmesi `StorageJournalFullError` hatası fırlatır (`code: 'STORAGE_JOURNAL_FULL'`, `reason: 'limit' | 'storage'`).
- **Yürütme, geri çekme ve çitli kurtarma**: `store.approve(approval)` işlevini yalnızca daha önce görülmemiş yetkili bir işlem için çağırın, döndürülen `StorageJobKey` değerini kalıcı hale getirin ve `jobs.run(key.id)` çalıştırın. `run(id)`, `observedSettlement: true` kullanır; yürütmeden önce geçerli sahibi, kalıcı iş sürümünü, geri çekme kanıtını ve depolama topolojisini doğrular ve belirsiz herhangi bir sonuçta `{ state: 'reconcile', batch }` döndürür. Bir yeniden başlatma sonrasında günlüğü `create: true` olmadan yeniden açın, `store.matchesApproval(reconstructed, savedKey)` doğrulamasını yapın ve `jobs.reconcile(savedKey.id)` çağırın — `reconcile` asla yeni iş rezerve etmez, göndermez veya yürütmez ve asla `approve()` çağırmaz.
  - **`store.declineReady(options: StorageDeclineOptions)`**: talep edilmemiş bir `'ready'` girdisini atomik olarak `'withdrawn'` (`StorageJobEntry['state']`) durumuna geçirir, `settleStorage({ outcome: 'declined-ready', key, proof, snapshot, submitted, ticket? })` gönderir ve yalnızca denetleyicinin uygulama makbuzu olmaksızın `revision + 1` düzeyinde `declined` kaydını oluşturduğunu doğruladıktan sonra `true` döndürür (`StorageJobJournal.withdrawalDigest?` kanıt özetini sağlar). Eksik bir onay yükümlülüğü açık tutar.
  - **`store.recoverCommitted(options: StorageRecoveryOptions)`**: kesinlikle daha yeni bir `successor` yürütme izni (daha yüksek dönem ve özdeş kök ilke özeti) altında beklenmedik bir sahip kaybının ardından, işlendiği kanıtlanmış, süresi dolmuş, gönderilmiş, sürümlü bir iş için acil durum tek denemelik uzlaşma sağlar. `StorageRecovery` (`outcome: 'committed'`, `successor`, 64 onaltılık karakterlik `fenceDigest`) döndüren `readFence(key)`, `successor` altında bilet süresi dolduktan sonra iki taze gözlem ve değişmemiş depolama topolojisi gerektirir; deftere kalıcı bir `minimumEpoch` tabanı kaydeder.

```ts
import { createHash } from 'node:crypto';
import {
  bindStorageJob,
  openStorageJournal,
  StorageJournalFullError,
  type StorageApproval,
  type StorageJobKey,
  type StorageJobPolicy,
  type StorageJobReceipt,
} from '@omnitron-dev/omnitron/storage-batch';
import type { IOmnitronInfraService } from '@omnitron-dev/omnitron/dto/services';

const sha256 = (value: string) => createHash('sha256').update(value).digest('hex');

export async function runApprovedStorageJob(
  infra: IOmnitronInfraService,
  policy: StorageJobPolicy,
  integrityKey: Uint8Array,
  executeOnce: (key: Readonly<StorageJobKey>, expiresAt: string) => Promise<void>,
  readReceipt: (key: Readonly<StorageJobKey>) => Promise<StorageJobReceipt | undefined>,
) {
  const store = openStorageJournal({
    file: '/var/lib/scheduler/storage-journal.sqlite',
    integrityKey,
    policy,
    maxEntries: 1024,
    execute: executeOnce,
    readReceipt,
  });

  try {
    const jobs = bindStorageJob(infra, policy, store.journal);
    const approval: StorageApproval = {
      id: 'page-0042',
      revision: 0,
      subjectHash: sha256('svc:catalog-sync'),
      sourceHash: sha256('snapshot-2027-01-01'),
      cursorHash: sha256('cursor-0041'),
      intentHash: sha256('sync-pages:42'),
      scratchBytes: 16 * 1024 * 1024,
      volumes: policy.destinations.map(({ maxBytes, ...pin }) => ({
        ...pin,
        bytes: Math.min(maxBytes, 64 * 1024 * 1024),
      })),
    };

    const key = store.approve(approval);
    const result = await jobs.run(key.id);
    return result.state === 'reconcile'
      ? await jobs.reconcile(key.id)
      : result;
  } catch (error) {
    if (error instanceof StorageJournalFullError) {
      throw new Error(`Storage journal full (${error.reason})`, { cause: error });
    }
    throw error;
  } finally {
    store.close();
  }
}
```

## Korunan altyapı bağlamaları {#retained-infrastructure-bindings}

Bir yığını eski ana makine sahipli altyapıdan (`postgres`, `minio`, `nominatim`) geçirirken `OmnitronRetainedBindings` (`omnitron retained-bindings`), yerel Unix soketi üzerinden çift taraflı Ed25519 + X25519 ECDH-ES/A256GCM mühürleme kullanan açık bir emanetçi (custodian) protokolü olarak çalışır:

| Komut | Etki |
| ------- | ------ |
| `omnitron retained-bindings identity` | Çift taraflı mühürleme için emanetçi açık anahtar kimliğini yazdırır |
| `omnitron retained-bindings approve <ticket> --expect <sha> --declaration <file> [--comparison <file>] [--options <file>]` | İncelenen eski bağlama biletini tam bildirim özetine göre onaylar |
| `omnitron retained-bindings apply <id> --expect <sha> (--source-approval <file> \| --capsule <file>) --out <new-file>` | Onaylanmış bir bağlama kapsülünü mühürler veya yeni bir çıktı dosyasına uygular |
| `omnitron retained-bindings revoke <id> --expect <sha>` | Daha önce onaylanmış bir bağlama biletini iptal eder |

## CLI yüzeyi {#cli-surface}

| Komut | Etki |
| ------- | ------ |
| `omnitron infra up` | Tüm altyapıyı hazırlar |
| `omnitron infra down` | Sahip olunan bağımsız konteynerleri gözlemlenen Docker ID'lerine göre durdurur ve kaldırır. Birimleri (volumes) korunur. Eski `--volumes` bayrağı hata döndürür. |
| `omnitron infra status [--stack <project>/<stack>]` (`ps`) | Yerel ana bilgisayar envanteri veya seçilen yığının gözlemlenen konteynerleri ve kurulumu |
| `omnitron infra logs [service] [-f] [-n N]` | Konteyner günlüklerini takip eder |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Yerel yığının PostgreSQL kabuğunu açar veya SQL'i tek seferlik çalıştırır. Komut, istemci çıkış durumunu döndürür. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Yerel yığının Redis kabuğunu açar veya seçilen veritabanında bir Redis komutu yürütür. |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | Kayıtlı bir yığın için migrasyonları inceler, yürütür veya denetler (`--release --ledger` ile hazırlanmış yerel sürüm migrasyonları dahil) ya da bağımsız çalışma alanı migrasyon betiklerini bağımlılık sırasına göre çalıştırır. Bkz. [Veritabanı migrasyonları](./migrations.md#preview-and-diagnosis). |
| `omnitron infra reset --yes` | Sahip olunan bağımsız konteynerleri yeniden oluşturur ve mevcut birimlerini yeniden kullanır. |

Tek bir ana bilgisayarda birden fazla yığın aynı servise sahip olduğunda, sahip olan yığını açıkça seçin. CLI, proje ve yığın etiketlerini eşleştirir ve incelenen konteyneri ID'ye göre açar. Eksik bir kapsamlı uygulama veritabanı, komutu hatayla sonlandırır. Uzak bir yığın için ilgili düğümde bir terminal açın ve komutu orada çalıştırın.

```bash
omnitron infra psql payments --stack sample/dev -c 'SELECT current_database()'
omnitron infra redis-cli --stack sample/dev --db 3 XLEN orders
```

→ Tam başvuru: [CLI / Altyapı](./cli.md#infrastructure).

## Hata modları {#failure-modes}

| Belirti | Neden | Çözüm |
| ------- | ----- | ----- |
| Uygulama "waiting for infrastructure" durumunda takılı kalıyor | Kritik servis sağlıksız veya zaman aşımına uğruyor | Kontrol etmek için `omnitron infra status`; `startupTimeout` değerini artırın |
| `omnitron infra up` port çakışması bildiriyor | İki yığın aynı port için yarışıyor | Yığın ayarlarında `portOffsets` kullanın |
| Uzlaştırıcı (reconciler) bir konteyneri sürekli yeniden oluşturuyor | İmaj değişmiş ancak önbellek bayatlamış | `docker pull` veya `omnitron infra reset` |
| Uygulamada hayalet (phantom) ortam değişkenleri var | Eski servis bildirimi temizlenmemiş | Hayalet temizleyici (phantom janitor) otomatik olarak halleder; saklama penceresinden sonra yeniden çalıştırın |
| Sağlık kontrolü geçiyor ancak uygulama bağlanamıyor | Ağ güvenlik duvarı / Docker ağı uyuşmazlığı | Konteynerin doğru ağda olduğunu doğrulayın; `omnitron infra logs <service>` çıktısını kontrol edin |

## Kaçınılması gereken kalıplar {#anti-patterns}

- **Uygulama kodunda `DATABASE_URL` değerini sabit kodlamak.** Alt sistemin tüm amacı bunu enjekte etmektir. `process.env.DATABASE_URL` üzerinden okuyun.
- **Temel servislerde `critical: true` ayarını atlamak.** Bu olmadan uygulama, veritabanı hazır olmadan başlar ve sert bir şekilde çöker. Varsayılan değer `true`dur; olduğu gibi bırakın.
- **DB ofsetleri olmadan dev ve staging arasında tek bir `redis` örneğini paylaşmak.** Anahtar alanları çakışır. `portOffsets` ve `redisDbOffset` kullanın.
- **Bir veritabanını temizlemek için konteyner sıfırlamayı kullanmak.** Sıfırlama, adlandırılmış birimleri (named volumes) korur. İçeriğini değiştirmek için veritabanının kendi gözden geçirilmiş bakım prosedürünü kullanın.
- **Ortam şablonlarına gizli bilgileri düz metin olarak gömmek.** `${secret:X}` şablonunu kullanın; arka plan servisi (daemon) enjeksiyon sırasında şifreyi çözer.
- **Çözümleyiciyi (resolver) atlayıp elle Docker compose yazmak.** `omnitron.config.ts` dosyasından sapmalar uzlaştırıcının sürekli yeniden denemesine (thrashing) yol açar.

## Hazırlama öncesi hazırlık durumu {#readiness-before-provisioning}

Bir ortamı başlatmadan önce `omnitron stack diagnose <project> <stack>` komutunu veya **Stacks → Diagnose** seçeneğini kullanın. Bu bir gözlemdir, uygulama kancalarının deneme (dry-run) yürütmesi değildir. Port rezerve etmeden veya yeni bir sahip kaydetmeden, hazırlama ile aynı çözümleyiciyi kullanarak yerel altyapı planını çözümler.

Otomatik olarak çıkarılan veritabanı ve bucket gereksinimleri, açık port veya kimlik bilgisi geçersiz kılmaları (overrides) karşısında korunur. Aynı konteyner için çakışan bildirimler, ilk uygulamanın spesifikasyonunu sessizce seçmek yerine planı reddeder. Geçersiz bir servis ön ayarı, farklı bir eski plana geri dönmek yerine çözümlemeyi başarısız kılar. Kapsam için [Console hazırlık raporları](./console.md#stacks) ve otomasyon için [CLI çıkış kodları](./cli.md#stack-management) belgelerine bakın.

## Ayrıca bkz. {#see-also}

- [Yapılandırma](./configuration.md) — `infrastructure: { ... }` tanımının bulunduğu yer
- [CLI](./cli.md#infrastructure) — `omnitron infra ...`
- [Servisler başvurusu](./services-reference.md) — `OmnitronInfra` yöntemleri
- [Mimari](./architecture.md#infrastructure-subsystem) — bunun yer aldığı bölüm
