---
sidebar_position: 8
id: "tr/omnitron/infrastructure"
slug: "/tr/docs/omnitron/infrastructure"
title: "Altyapı"
description: "Postgres / Redis / S3 / özel konteynerlerin bildirimsel olarak sağlanması."
locale: "tr"
canonicalId: "omnitron/infrastructure"
canonicalSha256: "91d608ed3c01e882"
---

# Altyapı {#infrastructure}

Omnitron, altyapıyı **uygulamalarınızın bildirimsel bağımlılıkları** olarak ele alır.
Bir uygulama neye ihtiyacı olduğunu bildirir (bir Postgres veritabanı, bir Redis örneği,
özel bir blokzincir daemon'ı veya başka herhangi bir şey). Sahip olan stack eksik
servisleri sağlar, bağlantı parametrelerini çözümler ve uygulama başlangıcında bunları
enjekte eder. Bir düğüm tahsisi (node allocation) veya harici olarak yönetilen bir
stack ise bu servislerin yeni bir kopyasını sağlamadan açık bağlantı ayarlarını kullanır.

Yerleşimleri ve bağlamaları incelemek için [topoloji çalışma alanını](./topology.md) kullanın.
Düğümler arası onarım, kaynak duyarlı yerleşim ve veri kurtarma işlemleri
[kontrol düzlemi tasarımını](./resilient-control-plane.md) izler; tek başına bir konteyner
sağlamak bu garantileri yerine getirmez.

`apps/omnitron/src/infrastructure/` temel alınarak doğrulanmıştır:

:::filetree{title="infrastructure/"}
- `infrastructure.service.ts` — orkestratör servisi
- `service-resolver.ts` — stack başına doğru sağlayıcıyı seçer
- `container-runtime.ts` — Docker sağlayıcısı
- `stack-infra-manager.ts` — stack başına yaşam döngüsü
- `server-registry.ts` — bare-metal bağlantı kayıt defteri
- `config-normalizer.ts` — şema doğrulama
- `host-ingress.service.ts` — Paylaşımlı ana makine (host) ingress yaşam döngüsü
- `host-ingress-config.ts` — Ana makine ağ geçidi (gateway) yapılandırması
- `infrastructure-gate.ts` — hazırlık bariyeri (bağımlılıklar sağlıklı olana kadar uygulama başlangıcını engeller)
- `phantom-endpoint-janitor.ts` — Ölü çözümlemeleri temizler
- `presets/` — yerleşik hazır ayarlar (postgres, redis, minio, openresty, tor)
- `runtime/` — Sağlayıcı çalışma zamanı sözleşmeleri
- `types.ts` — genel türler
:::

## İki bildirim katmanı {#two-layers-of-declaration}

| Katman | Ne bildirirsiniz | Nerede |
| ------ | ---------------- | ------ |
| **Ekosistem** | Tüm proje için hangi servislerin mevcut olduğu | `omnitron.config.ts` → `infrastructure: { ... }` |
| **Uygulama** | Bu belirli uygulamanın neye ihtiyaç duyduğu | `config/default.json` → `omnitron: { ... }` |

Ekosistem katmanı "5432 portunda şu veritabanlarıyla Postgres çalıştırıyoruz"
der; uygulama katmanı ise "şu ortam değişkenleriyle `main` veritabanına erişime
ihtiyacım var" der. Çözümleyici (resolver) ikisini birbirine bağlar.

## Altyapı sahipliği {#infrastructure-ownership}

Bağımlılık keşfi bir uygulamanın neye ihtiyaç duyduğunu yanıtlar. Her düğüme
bu bağımlılığı sağlama veya migrasyonlarını çalıştırma izni vermez. Bir stack'in
`infrastructureOwnership` alanı bu sorumluluğu bildirir:

| Mod | Sorumluluk |
| --- | ---------- |
| `stack` (varsayılan) | Stack keşfedilen gereksinimleri altyapı bildirimleriyle birleştirir, servisleri sağlar ve migrasyonlarının sahibi olur |
| `controller` | Oluşturulan yerel bir düğüm tahsisi, uygulamaları kontrolcünün sağladığı bağlantı ayarlarını kullanarak başlatır; `managedOrigin` alanı kaynak projeyi/stack'i tanımlar |
| `external` | Stack uygulamaları açıkça yapılandırılmış mevcut servislere karşı başlatır; harici bir operatör provizyon ve migrasyonların sahibi olur |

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

Kontrolcü kaynak stack'in altyapısından sorumlu kalmaya devam eder. Düğüm
tahsisinin yeniden başlatılması, uygulama gereksinimlerini yeni `sample/deployed`
konteynerleri olarak yeniden yorumlamamalı, varsayılan veritabanı/Redis uç
noktalarını ikame etmemeli veya migrasyonları yeniden çalıştırmamalıdır.
Oluşturulan tahsis, çözümlenmiş uygulama yapılandırmasını ve açık kaynak
bağlamasını korur. Bu durum Omnitron'un provizyon ve migrasyon aşamalarını
yönetir; uygulamanın kendi sahip olduğu başlangıç kancaları (startup hooks) yine
uygulamanın kendi yapılandırmasını izler ve aynı sahiplik politikasına uymalıdır.

Sahip olmayan modlar kontrolcünün uzak/küme (remote/cluster) stack'ine değil,
yalnızca yerel uygulama tahsislerine uygulanır. Stack düzeyindeki altyapı
bildirimlerini ve `serviceOverrides` tanımlarını reddederler ve diğer stack'lere
ait ekosistem varsayılanlarını yok sayarlar; uygulama bağlantılarını açıkça
sağlayın. Sahip olan bir stack, yalnızca bazı bağımlılıklar harici olduğunda
servis başına harici geçersiz kılmalar (overrides) kullanmaya devam edebilir.
Sahiplik tanılamaları bu durumları kullanılamayan bir Docker daemon'ından ayırt
eder. Uç nokta erişilebilirliği, kimlik bilgileri ve şema uygun kontrollerle
doğrulanana kadar harici hazırlık durumu **bilinmiyor** (unknown) olarak kalır;
provizyonun atlanması bir veritabanının hazır olduğunun kanıtı değildir.

Bir stack sahip olmayan duruma geçtiğinde sahiplik yenilemesi eski süreç içi
izleyicileri serbest bırakabilir. Konteynerleri durdurmaz veya kaldırmaz,
birimleri (volumes) değiştirmez ya da migrasyonları çalıştırmaz. `managedOrigin`
alanına sahip ancak açık bir sahiplik modu bulunmayan eski bir tahsis, taşınana
kadar güvenli hata modunda (fail-closed) durur. Bağlanmamış daha eski bir
oluşturulmuş yapılandırma adından tanınamaz; denetlenmiş bir kaynak bağlaması ve
uyumlu bir çalışma zamanı gerektirir. Yeni oluşturucu çalışan düğümleri geriye
dönük olarak düzeltmez.

`--keep-infrastructure` ile yapılan bir bakım durdurması da kalıcı bir koruma
politikasını saklar. İncelenmiş koruma başlatması (preservation start), provizyon
yapmadan veya kurulum ve migrasyonları yeniden çalıştırmadan mevcut yerel (native)
kaynakları yeniden kontrol eder. Düz başlatmalar ve otomatik başlatma bu politikayı
atlayamaz. Saklanan sürümü sürdürürken [koruma başlatması incelemesini](./cli.md#restart-with-preserved-infrastructure)
izleyin; yalnızca bu değişiklikler amaçlandığında ayrıca incelenmiş mutabakatı seçin.

## Hazırlık durumu zorunlu servis kurulumunu içerir {#readiness-includes-required-service-setup}

Çalışan bir konteyner, başarılı bir yerel sağlık yoklaması (health probe) ve
tamamlanmış servis kurulumu birbirinden ayrı olgulardır. Omnitron her üçünü de
tutar. `postProvision` içeren bir hazır ayarın, altyapı hazır hale gelmeden önce
başarıyla tamamlanması gerekir. PostgreSQL veritabanı oluşturma ve gerekli
eklentiler ile anonim erişimi devre dışı bırakılmış MinIO bucket oluşturma
işlemleri zorunlu kurulumdur. Kısmi başarı stack'in hazır bildirmesine izin
vermez; tanılama başarısız olan bildirimi tanımlar.

Kurulum durumunu ve nedenini görmek için `omnitron infra status --stack <project>/<stack>`
veya `omnitron stack status <project> <stack>` komutunu kullanın. Console aynı
kanıtı Containers ve stack altyapısı bölümlerinde gösterir. Docker sağlık sütunu
yerel yoklama sonucu olarak kalır; başarısız olmuş bir kurulumun yanında `healthy`
yazabilir. `pending` kurulumun henüz tamamlanmadığı anlamına gelir, `ready`
gözlemlenen konteyner nesli için tamamlanmayı doğrular ve `failed` başarısızlık
nedenini içerir. Eksik bir kurulum gözlemi **doğrulanmamış** demektir; daha eski
bir daemon veya yalnızca yerel listeleme kurulumun başarılı olduğunu kanıtlayamaz.
Yerel daemon kullanılamadığında kapsam dışı `infra status` komutu yalnızca yerel
verileri etiketler.

`--stack` olmadan envanter bu makineyi kapsar. `--stack example/dev` ile kontrolcü
genel projeyi ve stack'i çözümler, ardından kayıtlı sahiplik etiketlerine göre
yerel konteynerleri seçer. Uzak veya küme stack'i için yanıt düğümlerinden gelir.
Sıfır servis bildiren bir düğüm, envanterini hiç bildirmeyen bir düğümden ayrı
olarak tanımlanır. Eksik düğüm başına kapsam sıfırdan farklı bir çıkış kodu
döndürür ve yanıt veren düğümlerden gelen satırları korur. Kontrolcü istenen
stack'i çözümleyemezse komut hatayı bildirir.

Başarısız kurulum, yerel sağlık durumu izin verdiği sürece sınırlı geri çekilme
(bounded backoff) ile yeniden denenir. Bu işlem aksi halde sağlıklı olan bir
konteyneri yeniden başlatmaz. Yeni konteyner kimliği, yeniden başlatma zamanı veya
değişen kurulum bildirimleri önceki onayı geçersiz kılar. Arka uç devri (backend
handoff) gözlemleri korur; yerel yoklama başarısız bir kurulumu silemez. Daha
eski bir arka uç, geri alma (rollback) sonrasında bu yeni kurulum tanılamalarını
zorunlu kılmaz.

Özel hazır ayar kancaları idempotent olmalı ve herhangi bir zorunlu adım
başarısız olduğunda hata fırlatmalıdır. PostgreSQL eklentileri seçilen imajda
mevcut olmalıdır. MinIO kurulum yeniden denemeleri, daha eski bir yapılandırma
tarafından oluşturulmuş bir bucket için bile `anonymous=none` ayarını geri
yükler. Kurulum hataları Titan tanılamalarını kullanır ve metni sınırlandırmadan
önce bilinen servis kimlik bilgilerini maskeler. Bir altyapı hazırlık sonucu;
uygulama şeması migrasyonlarını, harici servisleri veya uçtan uca uygulama
sağlığını onaylamaz; bunların ayrı kontrolleri vardır.

Yerel regresyon kontrolü `node test/runtime/preset-readiness.mjs dist`
(derlemeden sonra `apps/omnitron` dizininden çalıştırılır), önbelleğe alınmış
PostgreSQL ve MinIO hazır ayar imajlarını gerektirir. Yalnızca ağı veya
yayınlanmış portu olmayan, sınırlı CPU/bellek ve bellek destekli veriye sahip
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

- **Hazır ayar kısa yolu** — `{ preset: 'postgres', config?: {...} }`. Hazır
  ayar kayıt defteri bunu tam bir `IServiceRequirement` yapısına genişletir.
- **Tam gereksinim** — özel servisler için doğrudan `IServiceRequirement`
  nesnesi.

### Yerleşik hazır ayarlar {#built-in-presets}

| Hazır Ayar | Tür | Varsayılan portlar | Notlar |
| ---------- | --- | ------------------ | ------ |
| `postgres` | veritabanı | `5432` | Yapılandırılabilir eklentiler, veritabanları, sürüm |
| `redis` | önbellek | `6379` | Yapılandırılabilir maxmemory politikası |
| `minio` | depolama | `9000` (API), `9001` (konsol) | Bucket'lar, kota, genel/özel (public/private) |
| `openresty` | ağ geçidi | `8080` | `configDir` bağlar, çalışırken yeniden yüklenebilir (hot-reloadable) Lua |
| `tor` | daemon | yapılandırılabilir | Gizli servis (hidden service) desteği |

Hazır ayarlar sürümlendirilir: omnitron sürümünü yükseltmek hazır ayar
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

Geriye dönük uyumluluk için hâlâ çalışır, ancak bundan böyle kanonik biçim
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

Çözümleyici bunu ekosistem düzeyindeki bildirimle birleştirir ve uygulama başına
ortam değişkeni enjeksiyonunu üretir.

### Kısa yol boolean değerleri {#shorthand-booleans}

| Bildirim | Etki |
| -------- | ---- |
| `"database": true` | Paylaşımlı Postgres içinde bu uygulama için otomatik olarak bir veritabanı oluştur; `DATABASE_URL` enjekte et |
| `"database": { "dialect": "mysql" }` | Diyalekt ipucu (hazır ayar mimarisi alternatifleri destekler; bugün yalnızca `postgres` yerleşik olarak sunulmaktadır) |
| `"redis": true` | Paylaşımlı Redis konteynerinde otomatik olarak bir Redis DB indeksi ata; `REDIS_URL` enjekte et |
| `"s3": true` | Paylaşımlı MinIO üzerinde varsayılan bucket (`image` / `docker.image` ile sabitlenmedikçe birlikte gelen MinIO Dockerfile'ından derlenir) |
| `"s3": { "bucket": "X", "quota": "10gb" }` | Kotalı adlandırılmış bucket |

`database.dedicated` ve `redis.dedicated` gelecekteki uyumluluk için TypeScript arayüzünde bulunur ancak çözümleyici tarafından **okunmaz** — bir stack'teki her uygulama tek bir PostgreSQL konteynerini (ayrı veritabanları) ve tek bir Redis konteynerini (ayrı DB indeksleri) paylaşır. Bir uygulama yalıtılmış bir sunucu gerektirdiğinde ayrı bir stack veya açık bir `serviceOverrides.external` ana makinesi kullanın.

### Özel altyapı {#custom-infrastructure}

Hazır ayarların ötesinde altyapıya ihtiyaç duyan uygulamalar için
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
| `${host}` | Provizyon sağlayıcının çözümlediği ana makine adı / IP |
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
`SEARCH_API_KEY=<decrypted value>` değerlerini alır.

### Ağ modları {#network-modes}

`networkMode`, tek bir bildirimin ortama göre farklı şekilde provizyon
yapmasını sağlar:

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

`networkMode` değerini stack düzeyinde veya ortam değişkeni aracılığıyla
ayarlayın; çözümleyici eşleşen varyantı seçer.

## Provizyon akışı {#provisioning-flow}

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

**Altyapı kapısı** (`infrastructure-gate.ts`), `critical: true` olarak
işaretlenen her servis sağlıklı olana kadar uygulama başlangıcını engeller.
Kritik olmayan servisler en iyi çaba (best-effort) esasına göre yönetilir.

## Stack düzeyinde geçersiz kılmalar {#stack-level-overrides}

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

- `external: { host, ports }` — provizyonu devre dışı bırakın, mevcut bir
  sunucuya yönlendirin.
- `docker: { ... }` — Docker yapılandırmasını geçersiz kılın.
- `bareMetal: { ... }` — bare-metal yapılandırmasını geçersiz kılın.
- `disabled: true` — bu stack için bu servisi tamamen atlayın.

Geçersiz kılmalar `<appName>/<serviceName>` anahtarları kullanılarak uygulama
kapsamına da alınabilir:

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
4. Sağlıklı olana kadar (veya `startupTimeout` süresince) Docker'ın sağlık kontrolünü yoklar.
5. Çözümleyiciye `ContainerState` durumunu raporlar.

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

`volumes` alanının bir dizi değil bir **eşleme** (`name → path | spec`) olduğuna ve konteyner ortam değişkenlerinin `env` değil `environment` olduğuna dikkat edin. `privileged` / `capabilities` alanı yoktur.

### Konteyner kaynak limitleri {#container-resource-limits}

`docker.resources`, aynı ayırıcı üzerinden servis konteynerlerine ve Docker uygulamalarına uygulanır:

```typescript
resources: {
  memory: '512m',
  memoryReservation: '256m',
  cpus: 0.5,
  shmSize: '64m',
}
```

Bellek boyutları Docker'ın ikili birimlerini kullanır. Pozitif bir RAM limiti veya rezervasyonu en az 6 MiB olmalıdır; rezervasyon, sıfırdan farklı bir kesin limiti aşamaz. Rezervasyon kesin bir üst sınır değil, esnek bir hedeftir. Sıfır bellek veya CPU değeri ilgili limiti kaldırır; takas alanını (swap) yapılandırmaz. CPU değerleri sonlu, negatif olmayan ve nano CPU cinsinden tam olarak temsil edilebilir olmalıdır. Sıfır paylaşımlı bellek boyutu Docker'ın varsayılanını seçer. Üst düzey `docker.shmSize`, mevcut olduğunda `docker.resources.shmSize` değerini geçersiz kılar.

Doğrulama; ağlar, birimler veya konteynerler oluşturulmadan önce çalışır. Oluşturma sonrasında Omnitron, CPU kotası geçersiz kılmaları dahil gerçek Docker `HostConfig` yapılandırmasını kontrol eder; yalnızca istenen spesifikasyon etiketi, limitlerin uygulandığının kanıtı değildir. Aynı gözlem, altyapı uzlaştırma ve devir benimseme süreçlerine de katılır.

**Mevcut dağıtımlar:** önceki sürümler kaynak bildirimlerini Docker'a iletmeden tutabiliyordu. Uzlaştırma artık durum bilgisi tutan servisler dahil bu tür konteynerleri yeniden oluşturma gerektirenler olarak raporlar. Bakım penceresinden önce planı, adlandırılmış birimleri, imaj sabitlemelerini ve gerçek limitleri inceleyin. Bir arka uç devri, uyumsuz altyapıyı sessizce kabul etmek yerine reddetmelidir; yeniden oluşturma gerektiğinde yeni konteyner kimliklerinin oluşması beklenir. Mevcut adlandırılmış birimler yeniden kullanılır, ancak konteyner değişimi servisi kesintiye uğratır.

### `IVolumeMount` {#ivolumemount}

```typescript
interface IVolumeMount {
  source:    string;     // host path (bind mount) or named volume
  target:    string;     // path inside the container
  readonly?: boolean;
}
```

Adlandırılmış birimler talep üzerine oluşturulur ve konteyner yeniden başlatmalarında korunur. Bağlama (bind) noktaları, ana makine yollarından doğrudan okuma yapar.

## Bare-metal sağlayıcısı {#bare-metal-provider}

`prod` yığınları için (veya Docker istemediğiniz her yerde) bare-metal sağlama (provisioning) ipuçları bildirin. Bunlar Omnitron'a hedef ana makinede servisin nasıl kurulacağını / bulunacağını / doğrulanacağını söyler:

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

Yönetmediğiniz harici bir ana makine için `external: { host, ports }` içeren bir yığın `serviceOverride` tanımını tercih edin (aşağıya bakın) — bu, sağlamayı devre dışı bırakır ve yalnızca bağlantıyı kurar.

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

Burada bir servis keşif katmanı yoktur (`consul` / `k8s` sağlayıcısı bulunmaz) — bare-metal yapılandırması kurulumu ve disk üzerindeki düzeni tanımlar. Canlı harici uç noktalar `serviceOverrides.external` üzerinden bağlanır.

### Ana makine paketlerini izleme {#tracking-host-packages}

Ana makine bağımlılıklarını, onları kullanan bare-metal varyantının altında bildirin. Örneğin, sistemdeki bir Tor proxy'sini kullanan bir servis, ana makine dağıtımının kararlı sürümünü izleyebilir.

```json
{
  "apt": {
    "latest": ["tor", "tor-geoipdb"],
    "repository": "https://deb.torproject.org/torproject.org"
  }
}
```

İsteğe bağlı HTTPS deposu, kendi `<VERSION_CODENAME>/main` ikili kanalını seçer. Bunu düğüm üzerinde kapsamı belirlenmiş bir `Signed-By` anahtarıyla yapılandırın. Bir depo belirtilmediğinde, adayı ana makinenin APT politikası seçer. `Requires=tor@default.service` gibi bir systemd bağımlılığı servisleri sıralar ve paket sürümü kısıtı taşımaz.

`omnitron infra inspect <project>/<stack>` yerel dizinleri okur; kurulu ve aday sürümleri, paket tutmalarını (holds) ve kaynak uyuşmazlıklarını raporlar. Yöneticiler aynı kanıtları Console'da **Stacks → Diagnose → Inspect hosts** altında okuyabilir. Yığın sağlaması, sürümleri çözümlemeden önce ayrıcalıksız özel bir `0700` APT durum dizininde paket listelerini yeniler. Önizleme, yeni geçişli bağımlılıkları listeler. Sağlama işlemi seçimi yeniden kontrol eder ve kaldırmaları, sürüm düşürmeleri, diğer kurulu paketlerdeki değişiklikleri veya değişen bir bağımlılık kümesini reddeder. Paket bakımcısı betikleri servisleri yeniden başlatabilir; bu nedenle canlı bir yükseltmeyi bakım penceresinde inceleyin. Paket kontrolleri inceleme ve sağlama sırasında çalışır. Dağıtımlar arasında güncellemelere ihtiyaç duyduğunuzda ana makinede zamanlanmış yama bakımı yapılandırın.

Dağıtım paketleri yerine doğrulanmış arşivler olarak sunulan bare-metal servisler için `binaryRelease` (`name`, `version`, `executables` ve `url`, `sha256` ile isteğe bağlı `directory` içeren mimariye özgü `archives[arch]`) bildirin. Sağlama, arşiv özetini doğrular ve çalıştırılabilir dosyaları ana makinenin Python 3.9+ doğrulayıcısını kullanarak `/opt/omnitron/binaries/<name>/<version>` altına çıkarır.

Docker `tor` ön ayarı ayrı bir paket yaşam döngüsüne sahiptir. Alpine 3.24 giriş noktası, konteynerde halihazırda bir paket kurulu olduğu durumlar dahil, başlangıçta Tor'u kararlı daldan çözümler. Çalışan işlemler yeniden başlatılana kadar mevcut ikili dosyalarını korur. Sistem proxy'sini ve onion ağ geçidini bağımsız olarak inceleyin.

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

Sağlık durumu, yalnızca konteyner `running` durumundayken geçerli bir Docker yoklamasıdır. Durdurulmuş, duraklatılmış veya yeniden başlatılan bir konteyner yaşam döngüsü durumunu ve `health: none` değerini raporlar; Docker'ın önceki çalıştırmadan kaydettiği yoklama güncel bir karar olarak yeniden kullanılmaz. `IStackInfraStatus['services'][name]` üzerindeki `startedAt` ve `healthCheck` (`{ completedAt, exitCode }`) alanları yalnızca konteyner `running` olduğunda, `exitCode` güvenli bir tam sayı olduğunda ve nanosaniye duyarlıklı karşılaştırma `completedAt >= startedAt` koşulunu doğruladığında doldurulur — aynı milisaniye içinde bile önceki bir konteyner örneğine ait yoklamalar atılır. `healthCheck`, son tamamlanan yerel yoklama için tanılama üst verisidir (toplam `health` durumundan ayrıdır ve daha yeni bir yoklama tamamlanmadığı sürece yoklamalar arasında tekrarlanabilir). Koruma kabulü ve `doctor` (`infra.health-probe`) güncel yerel yoklamaları zorunlu kılar: mevcut `(containerId, startedAt)` için en son tamamlanan yoklama eksikse, bayatsa (varsayılan olarak 60 saniyeden veya `interval + timeout` süresinden eskiyse) ya da başarısızsa (`exitCode !== 0` veya `failingStreak > 0`), Docker'ın toplam `healthy` dizesi artık yeterli değildir; koruma ön kontrolü `probe-unverified` ile engeller. Çıkış hataları, OOM sonlandırmaları ve nedenleri `error` içinde erişilebilir kalır. Aynı okuma CLI, Console (**Not ready**) ve topolojiyi besler.

Yerel bir Docker arka plan programı (daemon) yeniden başlatıldıktan sonra, `255` koduyla çıkış yapan ve `always`/`unless-stopped` olarak tutulan konteynerler, bir kardeşi iki dakika içinde yeniden başlatıldığında otomatik olarak kurtarılır ve yeniden yüklenen bir checkout ağ geçidi, bağlı ağaçlarını ve Lua baytlarını yeni çalışanlara (workers) karşı doğrular (daha eski arka uçlara köprü kurmak için `omnitron stack revalidate --checkout-restart` veya `xec update revalidate` kullanın).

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

Uzlaştırıcı her 30 saniyede bir ve ek olarak talep üzerine (`omnitron infra up` /
`infra down`) çalışır.

### Değiştirilen bildirimleri uygulama {#applying-changed-declarations}

Bir projenin yapılandırması yeniden okunduktan sonra, durdurulmuş veya başarısız
olmuş yığınını (stack) başlatmak mevcut altyapı bildirimini yeniden çözümler.
Yerel yönetici ve alıcı düğüm bu planı aynı sağlama (provisioning) yolu
üzerinden uygular. Mevcut bir gözlemci (observer) yeniden kullanılır; ilk
bildirimi kalıcı bir önbellek değildir. Zaten çalışmakta olan bir yığını
başlatmak idempotent kalır ve yapılandırma değişikliklerini dağıtmaz.

Değiştirilen bir imaj, ortam değişkeni, bağlama (mount), komut veya yerel
sağlık kontrolü, normal belirtim uzlaştırmasından (specification reconciliation)
geçer. Yalnızca etkilenen konteynerler yeniden oluşturulur; değişmeyen servisler
yerel kimliklerini korur. Adlandırılmış birimler (named volumes) yerinde kalır.
Veritabanı veya bucket kurulumunu değiştirmek, konteyner belirtimi değişmemiş
olsa bile önceki hazırlık (readiness) sonucunu geçersiz kılar ve zorunlu
kurulumun yeniden başarılı olması gerekir. Konteyner değişimi etkilenen servisi
kesintiye uğratabilir: değiştirilmiş bir bildirimi uygulamadan önce bu
kesintiyi planlayın ve veri/şema uyumluluğunu doğrulayın.

Önceki tanım değiştirilmeden önce adayın tamamı çözümlenir. Önceki sağlık
taramaları, yerel uzlaştırma ve uç nokta temizliği ilk olarak boşaltılır
(drain). Eşzamanlı sağlama, durdurma, sahiplik yenileme veya arka uç devri
(backend handoff), aynı yığın için çakışan bir işlemi sessizce onaylayamaz.
Başarısız bir yeniden deneme, tanılama ve yeniden deneme için gözlemciyi ve
kabul edilen istenen durumu korur. Geçersiz çözümleme önceki tanımı
bozulmadan bırakır.

Bir bildirimi kaldırmak gözlemcisini serbest bırakır; ilgili konteyneri veya
verilerini **silmez**. Açık kaldırma işlemi, yığına ait kaynaklar için hâlâ
olağan gözden geçirilmiş durdurma yolunu gerektirir. Yalnızca izlemeye yönelik
sahiplik yenilemesi de ayrı kalır: korunan bir konteynerin belirtimini
değiştiremez.

Yerel yeniden yapılandırmayı, idempotent yeniden denemeyi ve korunan bir birim
işaretçisiyle (volume sentinel) gözden geçirilmiş durdurma/başlatmayı sınamak
için derleme sonrasında `apps/omnitron` dizininden
`node test/runtime/stack-infrastructure-reconfiguration.mjs dist receipt.json`
komutunu çalıştırın. Test düzeneği (fixture), önbelleğe alınmış `alpine:3.24`
imajından iki izole konteyner kullanır, hiçbir port yayımlamaz ve doğrulama
sonrasında yalnızca kendi konteynerlerini ve geçici birimini kaldırır.

### Durdurduğunuz bir konteyner geri gelir {#a-container-you-stopped-comes-back}

Bu, operatörlerin ilk karşılaştığı durumdur ve başka bir şeyle karıştırılması
kolaydır. **Bildirilmiş ancak çalışmayan bir servis bir döngü adımı (tick)
içinde yeniden başlatılır** — durdurduktan en fazla 30 saniye sonra
`docker stop` geri alınmış gibi görünür. Daemon
`Service not running — auto-restarting` kaydını düşer.

Altyapıya karşı bir kesintiyi yeniden oluşturmaya çalışmadan önce bunu bilmekte
fayda var: `docker stop sample-dev-redis` servisi kapalı tutmak yerine yalnızca
bir sonraki uzlaştırma adımına kadar sürer. Konteynerin kendi `RestartCount`
değeri `0` olarak kalırken — bunu Docker yapmamıştır — `StartedAt` ileri gider;
bunu bir Docker yeniden başlatma politikasından bu şekilde ayırt edersiniz.
Bir servisi kapalı tutmak için onu `omnitron infra down` üzerinden durdurun
(bu, uzlaştırıcının düzelttiği bir sapma değil, bildirilmiş bir niyettir) veya
daemon'ın yönetmediği tek kullanımlık bir konteyner çalıştırın.

### Denemeyi ne zaman bırakır {#when-it-stops-trying}

Başarısız bir yeniden başlatma üstel geri çekilmeye (exponential backoff) girer:
30 saniyeden başlar ve iki katına çıkarak 15 dakikalık bir üst sınıra ulaşır.
Çalışmakta olan **sağlıksız** (**unhealthy**) bir konteynerin kurtarılması da
aynı gecikmeyi kullanır ve yeni konteyneri henüz sağlıklı hâle gelmemiş
başarılı bir oluşturma dâhil her yeniden oluşturma girişimini sayar. `starting`
durumu, bilinmeyen sağlık durumu ve başarılı bir oluşturma çağrısı kurtarmayı
doğrulamaz. Başarısız olmuş zorunlu bir kurulumu bulunmayan, `healthy` olarak
gözlemlenen (veya yerel prob bildirmeyen) çalışır durumdaki bir konteyner
gecikmeyi sıfırlar. Geri çekilme, daemon'ın tanılama günlüğünde görünür kalır.

Sağlıksız durumdan kurtarma aşağıdakilerin tümünü gerektirir:

- Aynı tam konteyner kimliği ve `StartedAt` için tamamlanmış, farklı başarısız
  Docker probları; önbelleğe alınmış tek bir sonucu yeniden okumak başka bir
  başarısızlık olarak sayılmaz.
- Söz konusu sağlıksız örneğin ilk geçerli gözleminden bu yana en az 60 saniye
  geçmiş olması ve süre sınırında veya sonrasında yeni bir başarısızlık
  gerçekleşmesi.
- En fazla 60 saniye öncesine ait olan, gelecek tarihli olmayan veya mevcut
  konteyner başlangıcından öncesine ait olmayan bir son prob. Eksik veya
  geçersiz yerel kanıt, konteyneri yerinde bırakır ve kurtarmanın neden
  beklediğini günlüğe kaydeder.
- Süresi dolmuş bir yeniden deneme gecikmesi ve kaldırmadan hemen önce yapılmış
  taze bir yerel inceleme. İyileşen, yeniden başlatılan veya değiştirilen bir
  konteyner bu kararı iptal eder.

Docker'ın kendi `restarting` durumu yerel yeniden başlatma politikasına
bırakılır. Otomatik sağlık kurtarma ve olağan sağlama aynı konteyner başına
değişiklik kilidini (mutation lock) kullanır ve izleme sahipliği devredilmeden
önce her ikisi de boşaltılır (drain). Yalnızca eşleşen Omnitron tahsis
etiketlerine sahip tam yerel kimlik kaldırılabilir. Prob komutu çıktısı
`healthCheck` alanının dışında tutulur; üstveri yalnızca tamamlanma zamanını
ve çıkış kodunu içerir, böylece komut çıktısı bu tanılama alanı üzerinden sızamaz.

Arka uç devri (backend handoff) yerel başarısızlık kanıtlarını ve yeniden deneme
gecikmelerini korur. Daha eski bir anlık görüntüyü (snapshot) içe aktarmak yeni
bir doğrulama penceresi başlatır: geçmiş yoklama sayıları farklı başarısızlıkları
kanıtlayamaz. Daha eski bir arka uca geri dönüş (rollback), o sürümün kurtarma
politikasını geri yükler; daha yeni güvenlik garantilerini korumaz.

Docker'ın gerçek prob zaman damgalarını ve geçen tolerans süresini doğrulamak
için derleme sonrasında `apps/omnitron` dizininden
`node test/runtime/native-health-recovery.mjs dist` komutunu çalıştırın. Bu
test, ağ, port veya birim olmadan 0.25 CPU ve 32 MiB belleğe sahip tek
kullanımlık bir konteynerde önbelleğe alınmış `alpine:3.24` imajını kullanır.
En az 60 saniye boyunca gerçek başarısızlığı ve kurtarmayı gözlemler, ardından
yalnızca kendi konteynerini kaldırır.

## Hayalet uç nokta temizleyicisi {#phantom-endpoint-janitor}

Çöken veya kaldırılan uygulamalar durum deposunda (state store) bayat ortam
değişkeni enjeksiyonları bırakır. Hayalet temizleyici (phantom janitor)
bunları süpürür:

- Yalnızca kaldırılmış uygulamalar tarafından referans verilen uç noktalar →
  hayalet (phantom) olarak işaretlenir.
- Saklama penceresinden daha eski hayalet uç noktalar durum deposundan silinir.
- Açıkça talep edilmedikçe alttaki Docker konteynerleri kaldırılmaz (operatör
  verileri saklamak isteyebilir).

## Altyapıda gizli anahtarlar {#secrets-in-infrastructure}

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

`:` işaretinden önceki dize şablonlarda kullanılan mantıksal addır;
`{ secret: 'X' }` ise daemon'ın şifrelenmiş gizli anahtar deposundaki
(`omnitron secret set X ...`) bir anahtara başvurur. Gizli anahtarlar
**enjeksiyon anında** çözümlenir — asla diske yazılmaz.

## Servis başına sağlık kontrolleri {#health-checks-per-service}

Sağlık kontrolü, iç içe prob bloklarından oluşan bir küme değil, tek bir
ayrıştırılmış `{ type, target }` çiftidir:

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

Dört prob türü vardır: `http`, `tcp`, `command` ve `jsonrpc` (JSON-RPC 2.0
daemon'ları ve RPC düğümleri için). Altyapı geçidi, bağımlı uygulamalar için
başlatma geçidini ne zaman açacağına karar vermek üzere bunları kullanır.

### Sınırlandırılmış JSON-RPC probları ve özel prob hesapları {#bounded-jsonrpc-probes}

JSON-RPC sağlık kontrolleri, `boundedProbe: true` seçeneğini etkinleştirmediğiniz
sürece mevcut `CMD-SHELL` komutunu ve `containerSpecHash` değerini korur
(açıkça tanımlanmış bir `docker.healthCheck` her zaman önceliklidir).
`boundedProbe` ayarını açıp kapatmak değişmez Docker sağlık kontrolünü
değiştirir ve her iki yönde de gözden geçirilmiş konteyner değişimi gerektirir
(`--infrastructure preserve` belirtim uyuşmazlıklarını reddeder):

- **Bütçelenmiş zaman aşımları ve güvenli `curl` bayrakları:** Dış Docker
  `timeout >= 2ms` gerektirir (varsayılan `'10s'`). Omnitron toplam aktarım
  süresini Docker zaman aşımının %80'i, bağlantı zaman aşımını ise bunun yarısı
  olacak şekilde en fazla `2s` (en az `1ms`; örn. `10s` → `2s` bağlantı, `8s`
  `--max-time`) olarak bütçeler ve `curl -q -sf --globoff --noproxy '*'`
  komutunu çalıştırır (`.curlrc`, proxy'ler ve URL globbing devre dışı
  bırakılır). `requireResult` olmadan, dış kabuğu
  `exec curl ... --output /dev/null` ile değiştirir.
- **Katı JSON-RPC 2.0 doğrulaması (`requireResult: true`):** Konteyner içinde
  `boundedProbe: true`, `curl` 8.4+ ve `jq` gerektirir. Yanıt boyutunu
  `--max-filesize 65536` (64 KiB) ile sınırlar ve curl çıkış kodunun `0`, HTTP
  durumunun `200` olduğunu ve tek bir JSON-RPC 2.0 nesnesi döndüğünü doğrular
  (`jsonrpc == "2.0"`, `id == "health"`, `error` alanı yok, `has("result")`,
  `.result != null` — `false` ve `0` geçerlidir — ve sonlu sayılar). `jq`
  eksikliği probun başarısız olmasına yol açar; prob çıktısının sızmaması için
  yanıt gövdesi ve ayrıştırma hataları atılır.
- **Kasa tarafından sağlanan prob kimlik bilgileri (`probeNetrcFile` / `probeNetrcAuth`):**
  Kimlik bilgilerini
  [`omnitron secret sync-probe-netrc <name> --key <key>`](./cli.md#secrets-encrypted-at-rest)
  ile sağlayın veya döndürün; bu komut `$OMNITRON_HOME/probe-netrc/<name>/health.netrc`
  dosyasını (`0700` izinli bir dizin içinde `0600` olarak) yazar.
  `docker.volumes` içinde **üst dizini** salt okunur olarak bağlayın
  (`readonly: true`; asla atomik döndürmeler boyunca eski inode'u sabitleyen
  doğrudan dosya bağlaması yapmayın), ardından
  `probeNetrcFile: "<mountTarget>/health.netrc"`, `probeNetrcAuth: "basic" | "digest"`,
  `boundedProbe: true` ayarlarını yapın ve satır içi `auth` alanını çıkarın.
  Çerez ile kimlik doğrulaması yapan daemon'lar özel bir `command` veya
  `docker.healthCheck` gerektirir.

## API ağ geçidi entegrasyonu {#api-gateway-integration}

`gateway` yapılandırıldığında (ön tanımlı veya özel), Omnitron `configDir`
dizininizdeki dosyalardan ve otomatik oluşturulan upstream eşlemelerinden bir
OpenResty yapılandırması üretir. Bunu `gateway-generator.ts` yapar.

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

Bu, uygulama sürecinizin port değiştirebilmesine rağmen operatör tarafından
yazılmış nginx yapılandırmasının değişmemesi anlamına gelir — oluşturulan
upstream eşlemesi her zaman güncel konumu işaret eder. Yerel Unix alan
soketlerine (Unix domain sockets) yönlendirme yaparken
`GATEWAY_UPSTREAM_TRANSPORT=unix` ayarlayın; Omnitron yalnızca TCP
upstream'leri gerektirdiğinde koşullu ana makine TCP güvenlik duvarı
kurallarını açar.

## Ana makineye ait genel ingress {#host-owned-public-ingress}

Çok kiracılı üretim Linux ana makinelerinde `OmnitronInfra`, uygulama yığınlarından
ve daemon yeniden başlatmalarından bağımsız olarak tek bir genel OpenResty
konteynerine sahiptir. Bu konteyner özel `omnitron.host-ingress.*` etiketlerini
taşır; `omnitron.managed`, proje ve yığın etiketlerini ise bilinçli olarak hariç
tutar, böylece yığın kapatmaları ve olağan `infra down` komutları onu asla
seçmez. Durum ve özel değişmez sertifika anlık görüntüleri
`~/.omnitron/host-ingress` içinde tutulur (kısıtlı izinlerle yedekleyin);
yayınlama işlemi `@sha256:...` özetiyle sabitlenmiş bir imaja karşı
`--pull never`, bir Linux `flock` kilidi ve sınırlandırılmış konteyner limitleri
(`1` çalışan, `1` CPU, `256 MiB` RAM, `64` PID, `64 MiB` tmpfs) kullanır.

Ana makineyi bir kez yapılandırın (ayarlar yapılandırmadan sonra değişmezdir;
kontrol dinleyicisi yalnızca `127.0.0.1` adresine bağlanır):

```bash
omnitron --json infra ingress configure host.json
```

`host.json` dosyası `image` (`openresty/openresty@sha256:...`), `httpPort`,
`httpsPort`, `controlPort`, `certificateRoot` ve `proxyPolicy`
(`{ "mode": "cloudflare-only", "trustedCidrs": [...], "allowLoopbackProbes": false }`
veya `{ "mode": "direct", "trustedCidrs": [] }`) alanlarını belirtir.
Bilinmeyen HTTP ana makineleri ve bilinmeyen TLS SNI istekleri reddedilir.

Uygulamalar, tam `(project, stack, app)` sahip demetiyle anahtarlanan
karşılaştır-ve-değiştir (compare-and-swap) nesilleri aracılığıyla rotaları
yayınlar (`expectedGeneration: null` yalnızca ilk yayınlamada kullanılır; yukarı
akışlar yalnızca düz `127.0.0.1` veya `::1` adresleriyle kısıtlıdır;
`maxBodyBytes` varsayılan olarak `16 MiB` değerindedir ve `1–128 MiB`
aralığıyla sınırlıdır):

| Komut | Etki |
| ------- | ------ |
| `omnitron --json infra ingress status` | Salt okunur durum: `generation`, `observedGeneration`, `applications`, `ownerRevisions`, `recoveryPending` |
| `omnitron --json infra ingress check <manifest>` | Salt okunur kabul denetimi (sahiplik, ayrılmış portlar, şema, sertifika SAN/anahtar eşleşmesi; `nativeConfigValidated: false` bildirir) |
| `omnitron --json infra ingress validate <manifest>` | `current` durumunu değiştirmeden değişmez hazırlama + gerçek `nginx -t` doğrulaması (`nativeConfigValidated: true`, `ownerRevision` döndürür) |
| `omnitron --json infra ingress apply <manifest>` | Atomik sembolik bağ yayınlama + geri döngü (loopback) nesil onayı (`preparedOwnerRevision` ve ilk eski `takeover` geçişini destekler) |
| `omnitron --json infra ingress remove <manifest>` | Diğer kiracıları bozmadan bir `(project, stack, app)` sahibini kaldırır |
| `omnitron --json infra ingress restore <manifest>` | Diğer kiracıları etkilemeden, `expectedGeneration` + `expectedOwnerRevision` ile korunan bir sahibi `fromGeneration` sürümüne geri alır |
| `omnitron --json infra ingress rollback-takeover <manifest>` | İkinci bir kiracı katılmadan önce ilk sıra-1 eski kaynak (origin) devrini geri alır |
| `omnitron --json infra ingress recover` | Bir çökme sonrasında kesintiye uğramış bir yayınlama veya devralma günlüğünü tamamlar ya da geri alır |

Bir dağıtım sırasında diğer kiracıları rahatsız etmeden tek bir kiracıyı bakım
moduna almak için alan adlarını, TLS ayarlarını ve `reservedPorts` değerlerini
koruyun ve konumlarını `[{ "path": "/", "deny": 503 }]` ile değiştirin (`503`,
`Retry-After: 60`, `Cache-Control: no-store` yanıtı döndürür). Uygulamaya ait
bir ana makine ağı (host-network) kaynağından ilk geçiş için ilk
`validate`/`apply` çağrısında bir `takeover` tanımlayıcısı (`containerId`,
`containerName`, `expectedLabels` ve sabitlenmiş yaprak DER `certificateSha256`
yoklaması) sağlayın; `stack start --infrastructure preserve --dry-run` doğrulanan
önceki örneği `retainedIngress` altında izler. Tam bir `stack stop` komutu
artık rotaları geri çekildikten sonra özgün projeyi kaldırmayı tamamlayabilir;
bu sırada sonraki hizmet veren nesli, etkin ana makine vekilini ve emekliye
ayrılan önceki kimliği doğrularken eksik bir durdurma sırasında otomatik yeniden
oluşturmayı engeller. Bkz.
[HOST-INGRESS.md](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/HOST-INGRESS.md).

## Depolama kökleri ve toplu rezervasyonlar {#storage-roots-and-batch-reservations}

Yerel birimleri veya MinIO nesne depolamasını büyüten uzun süreli işler, boş
disk alanı için yarışmak yerine denetleyiciye ait SQLite rezervasyonları
aracılığıyla kapasiteyi koordine edebilir. VM imajları, yedekleme depolama
alanı ve geçici (scratch) dizinler için örneğe özgü yerel dosya sistemi
kimliklerini (`device` + `inode`)
`omnitron storage roots [--vm <path>] [--backing <path>] [--scratch <path>] [--native] (--check | --review <digest>)`
komutuyla kaydedin (başlangıç değerleri `OMNITRON_STORAGE_VM_ROOT`,
`OMNITRON_STORAGE_BACKING_ROOT` ve `OMNITRON_STORAGE_SCRATCH_ROOT` üzerinden
verilebilir, `SavedDaemonConfig.storageRoots` altında kalıcı hale getirilir ve
RPC daemon ayarlarında asla dışa açılmaz). Sanal depolama kökleri yapılandırılmış
yönetilen bir ana (master) daemon üzerinde bu aynı kökler
[denetleyici metrikleri rezerv korumasını](./observability.md#metric-persistence-and-confirmation)
da etkinleştirir.

İki genel alt yol, paylaşılan kabul ve bütçe yardımcılarını dışa açar:

- **`@omnitron-dev/omnitron/storage-batch`** (`runStorageBatch`,
  `bindStorageJob`, `openStorageJournal`, `StorageJournalFullError`) —
  paylaşılan aygıtlar, bağlama noktası başı sınırlar ve VM/yedekleme/geçici
  kökler genelinde tepe büyümeyi rezerve eder (`minio-data` üzerinde `2x`
  büyümeyi hesaba katar), her toplu işi taze bir gözleme
  (`OmnitronInfra.observeStorage`, `reserveStorage`, `submitStorage`,
  `settleStorage`) karşı gönderir ve bekleyen biletleri denetleyici yeniden
  başlatmaları boyunca korur. Kapasiteyi serbest bırakmadan önce
  `submitStorage`/`settleStorage` çağrılarında tam bilet eşitliği ve mevcut
  sahip ile topolojiye uyan taze bir yazma sonrası gözlemi
  (`settleStorage({ ticket, outcome, snapshot })`) zorunlu kılmak için
  `StorageBatch` üzerinde `observedSettlement: true` parametresini geçin (eski
  bir denetleyici döndürülen kiralamada `observedSettlement: true` alanını
  atlamışsa `runStorageBatch`, korumasız bir yazmaya geri dönmek yerine
  gönderilmemiş rezervasyonu iptal eder ve `{ state: 'reconcile', batch }`
  döndürür). Kayıp bir yanıttan sonra yeniden kapatmadan veya göndermeden önce
  `OmnitronInfra.storageStatus` üzerinden uzlaştırın.
- **`@omnitron-dev/omnitron/runtime-space`** (`runtimeReserveBytes`,
  `minioHeadroom`, `storageMargin`) — dosya sistemi başına rezervi (1–8 GiB
  aralığına sıkıştırılmış kapasitenin 1/64'ü) ve MinIO yazma payını (bilinmeyen
  boyutlu parçalar için %1 taban artı 1 GiB veya bilinen boyutlu parçalar için
  `2x`) hesaplar. Console **Containers → Check space** ve
  `omnitron doctor --volumes-only` bu aynı payları okur.

### Güvenilir depolama işleri ve sınırlı yerel günlük {#trusted-storage-jobs}

Çalışan çökmelerinden çift yürütme yapmadan veya ayrılmış kapasiteyi erken
serbest bırakmadan sağ çıkması gereken güvenilir zamanlayıcılar için
`openStorageJournal` ile `bindStorageJob` işlevlerini eşleştirin (bkz.
[storage-jobs.md](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/docs/storage-jobs.md)):

- **İlke sabitleme (`StorageJobPolicy`)**: `project`, `stack`, `job`,
  `expectedOwner`, en fazla `32` benzersiz `(service, role)` hedefi
  (`'postgres-data' | 'postgres-wal' | 'minio-data'` içinde `role`, 64-onaltılık
  `containerId`, `startedAt`, mutlak `mount`, pozitif `maxBytes`) ve isteğe
  bağlı `maxScratchBytes` değerlerini sabitler. Herhangi bir `'postgres-data'`
  sabitlemesi, aynı `service` için eşleşen bir `'postgres-wal'` sabitlemesi
  gerektirir (ve tersi de geçerlidir).
- **Çalışma zamanı ve dosya sistemi değişmezleri (`openStorageJournal`)**:
  `node:sqlite` modülünü tembel olarak yükler ve **`enableDefensive` ve
  `StatementSync.prototype.iterate` özelliklerine sahip POSIX + `node:sqlite`**
  gerektirir (test edilen temel sürüm: **Node.js 24.13.0**). Günlük yolu,
  `process.getuid()` kullanıcısına ait `0700` izinli bir dizin içinde sembolik
  bağ içermeyen kurallı bir yol olmalı; `0600` izinli tek bağlantılı bir dosya
  (`umask 077` önerilir) ve SQLite dışında saklanan (`close()` çağrısında
  sıfırlanan) kararlı 32 baytlık bir `integrityKey` kullanmalıdır. Sağlama
  sırasında `create: true` parametresini **bir kez** geçin ve olağan
  başlatmalarda atlayın. Tüm meta veriler ve yuva başına kayıtlar sabit
  genişlikte doldurulur ve HMAC-SHA256 ile mühürlenir; böylece sonlandırıcı
  güncellemeler kapasite sınırında veritabanını asla büyütmez ve diskte hiçbir
  düz metin iş kimliği, sahip, bağlama noktası veya özet görünmez.
- **Sınırlı kapasite (`StorageJournalFullError`)**: `maxEntries` varsayılan
  olarak `1024` yaşam boyu kimliğidir (kapatılmış ve geri alınmış girdiler
  dahil). `store.capacity()` işlevi `{ limit, used, remaining,
  maxDatabaseBytes, settlementReserveBytes, quotaBytes }` döndürür —
  `maxEntries = 1024` iken `maxDatabaseBytes` değeri `8.25 MiB`
  (`(maxEntries + 32) * 8192`), `settlementReserveBytes` değeri `17.5 MiB`
  (`2 * maxDatabaseBytes + 1 MiB`) ve `quotaBytes` değeri `25.75 MiB` olur.
  Kimlik bütçesinin veya dosya sistemi kotasının tükenmesi
  `StorageJournalFullError` (`code: 'STORAGE_JOURNAL_FULL'`,
  `reason: 'limit' | 'storage'`) hatasını fırlatır.
- **Yürütme ve kurtarma karşılaştırması**: `store.approve(approval)` çağrısını
  yalnızca daha önce görülmemiş yetkili bir işlem için yapın, döndürülen
  `StorageJobKey` değerini kalıcı hale getirin ve `jobs.run(key.id)` işlevini
  çalıştırın. `run(id)` işlevi `observedSettlement: true` kullanır, tek kalıcı
  kapatma hakkını tüketmeden önce mevcut sahibi ve makbuzu doğrular (son
  makbuz okuması sırasında erişimin süresi dolarsa kapatma uygunluğunu korur)
  ve belirsiz herhangi bir sonuçta `{ state: 'reconcile', batch }` döndürür.
  Yeniden başlatmanın ardından günlüğü `create: true` olmadan yeniden açın,
  `store.matchesApproval(reconstructed, savedKey)` doğrulamasını yapın ve
  `jobs.reconcile(savedKey.id)` çağrısını yapın — `reconcile` asla yeni iş
  rezerve etmez, göndermez veya yürütmez ve asla `approve()` çağırmaz.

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

Bir yığını eski ana makineye ait altyapıdan (`postgres`, `minio`, `nominatim`)
taşırken `OmnitronRetainedBindings` (`omnitron retained-bindings`), yerel Unix
soketi üzerinden çift taraflı Ed25519 + X25519 ECDH-ES/A256GCM mühürleme
kullanan açık bir emanetçi (custodian) protokolü olarak çalışır:

| Komut | Etki |
| ------- | ------ |
| `omnitron retained-bindings identity` | Çift taraflı mühürleme için emanetçi genel anahtar kimliğini yazdırır |
| `omnitron retained-bindings approve <ticket> --expect <sha> --declaration <file> [--comparison <file>] [--options <file>]` | İncelenmiş bir eski bağlama biletini tam bildirim özetine karşı onaylar |
| `omnitron retained-bindings apply <id> --expect <sha> (--source-approval <file> \| --capsule <file>) --out <new-file>` | Onaylanmış bir bağlama kapsülünü mühürler veya yeni bir çıktı dosyasına uygular |
| `omnitron retained-bindings revoke <id> --expect <sha>` | Önceden onaylanmış bir bağlama biletini iptal eder |

## CLI yüzeyi {#cli-surface}

| Komut | Etki |
| ------- | ------ |
| `omnitron infra up` | Tüm altyapıyı sağlar |
| `omnitron infra down` | Sahip olunan tek başına konteynerleri gözlemlenen Docker kimliklerine göre durdurur ve kaldırır. Birimleri korunur. Eski `--volumes` bayrağı hata döndürür. |
| `omnitron infra status [--stack <project>/<stack>]` (`ps`) | Yerel ana makine envanteri veya seçilen yığının gözlemlenen konteynerleri ve kurulumu |
| `omnitron infra logs [service] [-f] [-n N]` | Konteyner günlüklerini canlı izler |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Yerel yığının PostgreSQL kabuğunu açar veya SQL'i bir kez çalıştırır. Komut, istemci çıkış durumunu döndürür. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Yerel yığının Redis kabuğunu açar veya seçilen veritabanında bir Redis komutu yürütür. |
| `omnitron infra migrate [app] [--dry-run]` | Çalışma alanı paketi geçiş (migration) betiklerini bağımlılık sırasına göre çözümler ve çalıştırır. Paketleri incelemek için `--dry-run` kullanın. |
| `omnitron infra reset --yes` | Sahip olunan tek başına konteynerleri yeniden oluşturur ve mevcut birimlerini yeniden kullanır. |

Tek bir ana makinede birden fazla yığında aynı hizmet bulunduğunda sahip yığını
açıkça seçin. CLI, proje ve yığın etiketlerini eşleştirir ve incelenen
konteyneri kimliğine göre açar. Kapsamlı bir uygulama veritabanının eksik
olması komutun hatayla sonlanmasına neden olur. Uzak bir yığın için düğümünde bir
terminal açın ve komutu orada çalıştırın.

```bash
omnitron infra psql payments --stack sample/dev -c 'SELECT current_database()'
omnitron infra redis-cli --stack sample/dev --db 3 XLEN orders
```

→ Tam başvuru: [CLI / Altyapı](./cli.md#infrastructure).

## Hata modları {#failure-modes}

| Belirti | Neden | Çözüm |
| ------- | ----- | ----- |
| Uygulama "waiting for infrastructure" durumunda takılı kalıyor | Kritik servis sağlıksız veya zaman aşımına uğruyor | Kontrol etmek için `omnitron infra status` çalıştırın; `startupTimeout` değerini artırın |
| `omnitron infra up` port çakışması bildiriyor | İki stack aynı port için yarışıyor | Stack ayarlarında `portOffsets` kullanın |
| Uzlaştırıcı (reconciler) bir konteyneri sürekli yeniden oluşturuyor | İmaj değişmiş ancak önbellek eski kalmış | `docker pull` veya `omnitron infra reset` |
| Uygulamada hayalet ortam değişkenleri var | Eski servis bildirimi temizlenmemiş | Hayalet temizleyici (phantom janitor) bunu otomatik olarak halleder; saklama penceresinden sonra yeniden çalıştırın |
| Sağlık kontrolü geçiyor ancak uygulama bağlanamıyor | Ağ güvenlik duvarı / Docker ağı uyumsuzluğu | Konteynerin doğru ağda olduğunu doğrulayın; `omnitron infra logs <service>` çıktısını kontrol edin |

## Anti-pattern'ler {#anti-patterns}

- **Uygulama kodunda `DATABASE_URL` değerini sabit kodlamak (hardcode etmek).** Alt sistemin temel amacı bu değeri enjekte etmektir. `process.env.DATABASE_URL` üzerinden okuyun.
- **Temel servislerde `critical: true` ayarını atlamak.** Bu ayar olmadan uygulama, veritabanı hazır olmadan başlar ve sert bir şekilde çöker. Varsayılan değer `true`'dur; olduğu gibi bırakın.
- **Dev ve staging ortamları arasında DB offset'leri olmadan tek bir `redis` örneğini paylaşmak.** Anahtar uzayları (keyspace) çakışır. `portOffsets` ve `redisDbOffset` kullanın.
- **Bir veritabanını temizlemek için konteyner sıfırlamayı kullanmak.** Sıfırlama işlemi adlandırılmış birimleri (named volumes) korur. İçeriğini değiştirmek için veritabanının kendi gözden geçirilmiş bakım prosedürünü kullanın.
- **Gizli anahtarları (secret) ortam şablonlarına düz metin olarak gömmek.** `${secret:X}` şablonunu kullanın; daemon şifreyi enjeksiyon sırasında çözer.
- **Çözümleyiciyi (resolver) atlayarak elle Docker Compose dosyası yazmak.** `omnitron.config.ts` ile oluşan sapmalar uzlaştırıcının sürekli yeniden işlem yapmasına (thrashing) yol açar.

## Provizyon öncesi hazırlık kontrolü {#readiness-before-provisioning}

Bir ortamı başlatmadan önce `omnitron stack diagnose <project> <stack>` komutunu veya **Stacks → Diagnose** seçeneğini kullanın. Bu işlem uygulama kancalarının (hook) bir deneme çalıştırması (dry-run) değil, bir gözlem işlemidir. Port ayırmadan veya yeni bir sahip (owner) kaydetmeden, provizyon ile aynı çözümleyiciyi kullanarak yerel altyapı planını çözümler.

Otomatik olarak çıkarılan veritabanı ve bucket gereksinimleri, açık port veya kimlik bilgisi geçersiz kılmaları (override) durumunda da korunur. Aynı konteyner için çakışan bildirimler, sessizce ilk uygulamanın belirtimini seçmek yerine planı reddeder. Geçersiz bir servis ön ayarı (preset), farklı bir eski plana geri dönmek yerine çözümlemeyi başarısız kılar. Kapsam için [Console hazırlık raporlarına](./console.md#stacks) ve otomasyon için [CLI çıkış kodlarına](./cli.md#stack-management) bakın.

## Ayrıca bkz. {#see-also}

- [Yapılandırma](./configuration.md) — `infrastructure: { ... }` bölümünün bulunduğu yer
- [CLI](./cli.md#infrastructure) — `omnitron infra ...`
- [Servis referansı](./services-reference.md) — `OmnitronInfra` metotları
- [Mimari](./architecture.md#infrastructure-subsystem) — bu bileşenin mimarideki yeri
