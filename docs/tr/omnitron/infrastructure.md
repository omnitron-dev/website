---
sidebar_position: 8
id: "tr/omnitron/infrastructure"
slug: "/tr/docs/omnitron/infrastructure"
title: "Altyapı"
description: "Postgres / Redis / S3 / özel konteynerlerin bildirimsel olarak sağlanması."
locale: "tr"
canonicalId: "omnitron/infrastructure"
canonicalSha256: "34ff68b3955845f2"
---

# Altyapı {#infrastructure}

Omnitron, altyapıyı **uygulamalarınızın bildirimsel bağımlılıkları** olarak ele
alır. Bir uygulama neye ihtiyaç duyduğunu bildirir (bir Postgres veritabanı,
bir Redis örneği, özel bir blokzincir arka plan servisi, herhangi bir şey).
Sahip olan yığın (stack) eksik servisleri sağlar, bağlantı parametrelerini çözümler
ve uygulama başlangıcında bunları enjekte eder. Bir düğüm tahsisi (node allocation)
veya harici olarak yönetilen yığın, bu servislerin başka bir kopyasını sağlamadan
açık bağlantı ayarlarını kullanır.

Yerleşimleri ve bağlamaları incelemek için [topoloji çalışma alanını](./topology.md)
kullanın. Düğümler arası onarım, kaynak farkındalıklı yerleşim ve veri kurtarma
[kontrol düzlemi tasarımını](./resilient-control-plane.md) izler; tek başına bir
konteyner sağlamak bu garantileri uygulamaz.

`apps/omnitron/src/infrastructure/` üzerinde doğrulanmıştır:

:::filetree{title="infrastructure/"}
- `infrastructure.service.ts` — orkestrasyon servisi
- `service-resolver.ts` — yığın başına doğru sağlayıcıyı seçer
- `container-runtime.ts` — Docker sağlayıcısı
- `stack-infra-manager.ts` — yığın başına yaşam döngüsü
- `server-registry.ts` — bare-metal bağlantı kayıt defteri
- `config-normalizer.ts` — şema doğrulama
- `host-ingress.service.ts` — Paylaşılan konak giriş (host ingress) yaşam döngüsü
- `host-ingress-config.ts` — Konak ağ geçidi yapılandırması
- `infrastructure-gate.ts` — hazırlık bariyeri (bağımlılıklar sağlıklı olana kadar uygulama başlatmayı engeller)
- `phantom-endpoint-janitor.ts` — Ölü çözümlemeleri temizler
- `presets/` — yerleşik hazır ayarlar (postgres, redis, minio, openresty, tor)
- `runtime/` — Sağlayıcı çalışma zamanı sözleşmeleri
- `types.ts` — genel türler
:::

## İki bildirim katmanı {#two-layers-of-declaration}

| Katman | Ne bildirirsiniz | Nerede |
| ----- | ---------------- | ----- |
| **Ekosistem** | Tüm proje için hangi servislerin mevcut olduğu | `omnitron.config.ts` → `infrastructure: { ... }` |
| **Uygulama** | Bu belirli uygulamanın neye ihtiyaç duyduğu | `config/default.json` → `omnitron: { ... }` |

Ekosistem katmanı "5432 portunda şu veritabanlarıyla Postgres çalıştırıyoruz" der;
uygulama katmanı ise "Şu ortam değişkenleriyle `main` veritabanına erişime
ihtiyacım var" der. Çözümleyici (resolver) ikisini birbirine bağlar.

## Altyapı sahipliği {#infrastructure-ownership}

Bağımlılık keşfi bir uygulamanın neye ihtiyaç duyduğunu yanıtlar. Her düğüme bu
bağımlılığı sağlama veya migrasyonlarını çalıştırma izni vermez. Bir yığının
`infrastructureOwnership` alanı bu sorumluluğu bildirir:

| Mod | Sorumluluk |
| --- | --- |
| `stack` (varsayılan) | Yığın, keşfedilen gereksinimleri altyapı bildirimleriyle birleştirir, servisleri sağlar ve migrasyonlarının sahibi olur |
| `controller` | Oluşturulan bir yerel düğüm tahsisi, uygulamaları denetleyici tarafından sağlanan bağlantı ayarlarıyla başlatır; `managedOrigin` alanı kaynak projeyi/yığını tanımlar |
| `external` | Yığın, uygulamaları açıkça yapılandırılmış mevcut servislere karşı başlatır; harici bir operatör sağlama ve migrasyonların sahibi olur |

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
`sample/deployed` konteynerleri olarak yeniden yorumlamamalı, varsayılan
veritabanı/Redis uç noktalarını ikame etmemeli veya migrasyonları yeniden
çalıştırmamalıdır. Oluşturulan tahsis, çözümlenmiş uygulama yapılandırmasını ve
açık kaynak bağlamasını korur. Bu durum Omnitron'un sağlama ve migrasyon
aşamalarını yönetir; uygulama sahipliğindeki başlangıç kancaları (startup hooks)
yine uygulamanın kendi yapılandırmasını izler ve aynı sahiplik politikasına
uymak zorundadır.

Sahip olmayan (non-owning) modlar yalnızca yerel uygulama tahsisleri için geçerlidir;
denetleyicinin uzak/küme yığını için geçerli değildir. Yığın düzeyindeki altyapı
bildirimlerini ve `serviceOverrides` ayarlarını reddeder, diğer yığınlara ait
ekosistem varsayılanlarını yok sayarlar; uygulama bağlantılarını açıkça sağlayın.
Sahip olan bir yığın, yalnızca bazı bağımlılıklar harici olduğunda servis başına
harici geçersiz kılmaları (external overrides) yine de kullanabilir. Sahiplik
tanılama bilgileri bu durumları kullanılamayan bir Docker arka plan servisinden
ayırt eder. Uç nokta erişilebilirliği, kimlik bilgileri ve şema uygun kontrollerle
doğrulanana kadar harici hazırlık durumu **bilinmiyor** olarak kalır; sağlamayı
atlamak bir veritabanının hazır olduğunun kanıtı değildir.

Bir sahiplik yenilemesi, bir yığın sahip olmayan duruma geçtiğinde geçersizleşen
süreç içi izleyicileri serbest bırakabilir. Konteynerleri durdurmaz veya kaldırmaz,
birimleri (volumes) değiştirmez ya da migrasyon çalıştırmaz. `managedOrigin`
içeren ancak açık bir sahiplik modu bulunmayan eski bir tahsis, taşınana kadar
kapalı başarısız (fail closed) olur. Bağlanmamış eski bir oluşturulan yapılandırma
adından tanımlanamaz; denetlenmiş bir kaynak bağlaması ve uyumlu bir çalışma
zamanı gerektirir. Yeni oluşturucu çalışan düğümleri geriye dönük olarak düzeltmez.

`--keep-infrastructure` ile yapılan bir bakım durdurması da kalıcı bir koruma
politikası tutar. İncelenen koruma başlatması (preservation start), sağlama
yapmadan veya kurulum ve migrasyonları yeniden çalıştırmadan mevcut yerel
kaynakları yeniden kontrol eder. Düz başlatmalar ve otomatik başlatma bu
politikayı atlayamaz. Korunan sürümü sürdürürken [koruma başlatması incelemesini](./cli.md#restart-with-preserved-infrastructure)
izleyin; yalnızca bu değişiklikler amaçlandığında ayrıca incelenen mutabakatı
(reconciliation) seçin.

## Hazırlık durumu gerekli servis kurulumunu içerir {#readiness-includes-required-service-setup}

Çalışan bir konteyner, başarılı bir yerel sağlık yoklaması ve tamamlanmış servis
kurulumu ayrı olgulardır. Omnitron üçünü de korur. `postProvision` içeren bir
hazır ayar, altyapı hazır hale gelmeden önce başarıyla tamamlanmalıdır.
PostgreSQL veritabanı oluşturma ve gerekli uzantılar ile anonim erişimin devre
dışı bırakıldığı MinIO kova (bucket) oluşturma işlemleri zorunlu kurulumlardır.
Kısmi başarı, yığının hazır bildirmesine izin vermez; tanılama bilgisi başarısız
olan bildirimi tanımlar.

Kurulum durumunu ve nedenini görmek için `omnitron infra status --stack <project>/<stack>`
veya `omnitron stack status <project> <stack>` kullanın. Console, Containers ve
yığın altyapısında aynı kanıtı gösterir. Docker sağlık sütunu yerel yoklama
sonucu olarak kalır; başarısız bir kurulumun yanında `healthy` diyebilir. `pending`
kurulumun henüz tamamlanmadığı anlamına gelir, `ready` gözlemlenen konteyner
nesli için tamamlanmayı onaylar ve `failed` nedenini içerir. Eksik bir kurulum
gözlemi **doğrulanmamıştır**; daha eski bir arka plan servisi veya yalnızca yerel
bir listeleme, kurulumun başarılı olduğunu kanıtlayamaz. Yerel arka plan servisi
kullanılamadığında, kapsam belirtilmemiş `infra status` yalnızca yerel verileri
etiketler.

`--stack` olmadan envanter bu makineyi kapsar. `--stack example/dev` ile
denetleyici genel projeyi ve yığını çözümler, ardından kayıtlı sahiplik
etiketlerine göre yerel konteynerleri seçer. Uzak veya küme yığını için yanıt
düğümlerinden gelir. Sıfır servis bildiren bir düğüm, envanterini bildirmeyen bir
düğümden ayrı olarak tanımlanır. Eksik düğüm başına kapsam sıfır olmayan bir
çıkış kodu döndürür ve yanıt veren düğümlerden gelen satırları korur. Denetleyici
istenen yığını çözümleyemezse komut hatayı bildirir.

Başarısız kurulum, yerel sağlık durumu izin verdiği sürece sınırlı geri çekilme
(bounded backoff) ile yeniden denenir. Bu durum, aksi halde sağlıklı olan bir
konteyneri yeniden başlatmaz. Yeni konteyner kimliği, yeniden başlatma zamanı veya
değişen kurulum bildirimleri önceki onayı geçersiz kılar. Arka uç devri (backend
handoff) gözlemleri korur; yerel yoklama başarısız bir kurulumu silemez. Daha eski
bir arka uç, geri alma sonrasında bu yeni kurulum tanılama kurallarını uygulamaz.

Özel hazır ayar kancaları idempotent olmalı ve herhangi bir zorunlu adım hatasında
hata fırlatmalıdır. PostgreSQL uzantıları seçilen imajda mevcut olmalıdır. MinIO
kurulum yeniden denemeleri, daha eski bir yapılandırma tarafından oluşturulan
bir kova için bile `anonymous=none` ayarını geri yükler. Kurulum hataları Titan
tanılama bilgilerini kullanır ve metni sınırlamadan önce bilinen servis kimlik
bilgilerini maskeler. Bir altyapı hazırlık sonucu, uygulama şema migrasyonlarını,
harici servisleri veya uçtan uca uygulama sağlığını onaylamaz; bunların ayrı
kontrolleri vardır.

Yerel regresyon kontrolü `node test/runtime/preset-readiness.mjs dist` (derlemeden
sonra `apps/omnitron` içinden), önbelleğe alınmış PostgreSQL ve MinIO hazır ayar
imajlarını gerektirir. Yalnızca ağı veya yayınlanmış portları olmayan, sınırlı
CPU/belleğe ve bellek destekli veriye sahip özel konteynerler oluşturur ve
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

- **Hazır ayar kısayolu** — `{ preset: 'postgres', config?: {...} }`. Hazır
  ayar kayıt defteri tam bir `IServiceRequirement` yapısına genişler.
- **Tam gereksinim** — özel servisler için doğrudan `IServiceRequirement`
  nesnesi.

### Yerleşik hazır ayarlar {#built-in-presets}

| Hazır Ayar | Tür | Varsayılan portlar | Notlar |
| ------ | ---- | ------------- | ----- |
| `postgres` | veritabanı | `5432` | Yapılandırılabilir uzantılar, veritabanları, sürüm |
| `redis` | önbellek | `6379` | Yapılandırılabilir maxmemory politikası |
| `minio` | depolama | `9000` (API), `9001` (konsol) | Kovalar, kota, genel/özel |
| `openresty` | ağ geçidi | `8080` | `configDir` bağlar, çalışırken yeniden yüklenebilir Lua |
| `tor` | arka plan servisi | yapılandırılabilir | Gizli servis desteği |

Hazır ayarlar sürümlendirilmiştir: omnitron sürümünü yükseltmek hazır ayar
varsayılanlarını değiştirebilir, ancak her proje kendi ekosistem yapılandırmasını
sabitleyebilir.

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

Geriye dönük uyumluluk için hâlâ çalışır, ancak bundan sonra birleşik
`services: { ... }` haritası kanonik biçimdir.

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

### Kısayol mantıksal değerleri (booleans) {#shorthand-booleans}

| Bildirim | Etki |
| ----------- | ------ |
| `"database": true` | Paylaşılan Postgres içinde bu uygulama için otomatik olarak bir veritabanı oluşturur; `DATABASE_URL` enjekte eder |
| `"database": { "dialect": "mysql" }` | Lehçe (dialect) ipucu (hazır ayar mimarisi alternatifleri destekler; bugün yalnızca `postgres` yerleşik olarak sunulur) |
| `"redis": true` | Paylaşılan Redis konteynerinde otomatik olarak bir Redis DB indeksi atar; `REDIS_URL` enjekte eder |
| `"s3": true` | Paylaşılan MinIO üzerinde varsayılan kova (`image` / `docker.image` ile sabitlenmedikçe yerleşik MinIO Dockerfile'dan derlenir) |
| `"s3": { "bucket": "X", "quota": "10gb" }` | Kotalı adlandırılmış kova |

`database.dedicated` ve `redis.dedicated`, gelecekteki uyumluluk için TypeScript
arayüzünde mevcuttur ancak çözümleyici tarafından **okunmaz** — bir yığındaki
her uygulama tek bir PostgreSQL konteynerini (ayrı veritabanları) ve tek bir
Redis konteynerini (ayrı DB indeksleri) paylaşır. Bir uygulama yalıtılmış bir
sunucu gerektirdiğinde ayrı bir yığın veya açık bir `serviceOverrides.external`
konağı kullanın.

### Özel altyapı {#custom-infrastructure}

Hazır ayarların ötesinde altyapıya ihtiyaç duyan uygulamalar için
`infrastructure: { <name>: {...} }` altında tam bir `IServiceRequirement`
bildirin.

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

| Şablon | Çözümlenen değer |
| -------- | ----------- |
| `${host}` | Sağlayıcı tarafından çözümlenen konak adı / IP |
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
`SEARCH_API_KEY=<decrypted value>` alır.

### Ağ modları {#network-modes}

`networkMode`, tek bir bildirimin ortama göre farklı şekilde sağlanmasına olanak tanır:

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

**Altyapı kapısı** (`infrastructure-gate.ts`), her `critical: true` servisi
sağlıklı olana kadar uygulamanın başlamasını engeller. Kritik olmayan servisler
en iyi çaba (best-effort) esasına göre çalışır.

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

- `external: { host, ports, secrets?: Record<string, string | SecretRef> }` — sağlamayı devre dışı bırakır, mevcut bir sunucuya işaret eder.
- `docker: { ... }` — Docker yapılandırmasını geçersiz kılar.
- `bareMetal: { ... }` — bare-metal yapılandırmasını geçersiz kılar.
- `startupTimeout?: number` — başlangıç hazırlık zaman aşımını (ms) geçersiz kılar.
- `disabled: true` — bu yığın için bu servisi tamamen atlar.

Geçersiz kılmalar, `<appName>/<serviceName>` anahtarları kullanılarak uygulama
kapsamında da tanımlanabilir:

```typescript
serviceOverrides: {
  // Only the analytics app's search uses a custom image:
  'analytics/search': { docker: { image: 'opensearch:2.x' } },
}
```

## Docker sağlayıcısı {#docker-provider}

Docker, `dev` / `test` yığınları için varsayılan seçenektir. Sağlayıcı:

1. İmajı çeker (yerelde yoksa).
2. Eksikse konteyner ağını oluşturur.
3. Konteyneri bildirilen portlar / birimler / ortam değişkenleriyle başlatır.
4. Sağlıklı duruma gelene kadar (veya `startupTimeout` süresince) Docker'ın sağlık denetimini yoklar.
5. Çözümleyiciye `ContainerState` bilgisini bildirir.

Konteyner yaşam döngüsü uzlaştırılır — sağlayıcı, bildirilen servislerin
çalışan konteynerlerle eşleştiğini periyodik olarak doğrular. Sapma
gösteren konteynerler yeniden başlatılır; sahipsiz kalanlar kaldırılır.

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

`volumes` alanının bir dizi değil, bir **eşlem** (`name → path | spec`) olduğuna
ve konteyner ortam değişkenlerinin `env` değil `environment` olarak tanımlandığına
dikkat edin. `privileged` / `capabilities` alanı yoktur.

### Konteyner kaynak sınırları {#container-resource-limits}

`docker.resources`, aynı ayırıcı aracılığıyla servis konteynerlerine ve Docker
uygulamalarına uygulanır:

```typescript
resources: {
  memory: '512m',
  memoryReservation: '256m',
  cpus: 0.5,
  shmSize: '64m',
}
```

Bellek boyutları Docker'ın ikili birimlerini kullanır. Pozitif bir RAM sınırı
veya rezervasyonu en az 6 MiB olmalıdır; bir rezervasyon sıfır olmayan bir katı
sınırı aşamaz. Rezervasyon, katı bir üst sınır değil esnek bir hedeftir. Sıfır
bellek veya CPU değeri o sınırı kaldırır; takas alanını yapılandırmaz. CPU
değerleri sonlu, negatif olmayan ve nano CPU cinsinden tam olarak ifade
edilebilir olmalıdır. Sıfır paylaşımlı bellek boyutu Docker'ın varsayılanını
seçer. Üst düzey `docker.shmSize`, mevcut olduğunda `docker.resources.shmSize`
değerini geçersiz kılar.

Doğrulama; ağlar, birimler veya konteynerler oluşturulmadan önce çalıştırılır.
Oluşturma sonrasında Omnitron, CPU kotası geçersiz kılmaları da dahil olmak üzere
gerçek Docker `HostConfig` yapılandırmasını denetler; yalnızca istenen
spesifikasyon etiketi sınırların uygulandığının kanıtı değildir. Aynı gözlem,
altyapı uzlaştırması ve devir kabulü süreçlerine de katılır.

**Mevcut dağıtımlar:** önceki sürümler, kaynak bildirimlerini Docker'a
iletmeden saklayabiliyordu. Uzlaştırma artık durum bilgisi tutan servisler de
dahil olmak üzere bu konteynerleri yeniden oluşturulması gerekenler olarak
raporlar. Bir bakım penceresinden önce planı, adlandırılmış birimleri, imaj
sabitlemelerini ve gerçek sınırları inceleyin. Bir arka uç devri, uyumsuz
altyapıyı sessizce kabul etmek yerine reddetmelidir; yeniden oluşturma
gerektiğinde yeni konteyner kimliklerinin oluşması beklenir. Mevcut
adlandırılmış birimler yeniden kullanılır, ancak konteyner değişimi servisi
kesintiye uğratır.

### `IVolumeMount` {#ivolumemount}

```typescript
interface IVolumeMount {
  source:    string;     // host path (bind mount) or named volume
  target:    string;     // path inside the container
  readonly?: boolean;
}
```

Adlandırılmış birimler talep üzerine oluşturulur ve konteyner yeniden
başlatmalarından sağ çıkar. Bağlama noktaları (bind mounts), konak yollarından
birebir okuma yapar.

## Bare-metal sağlayıcısı {#bare-metal-provider}

`prod` yığınları için (veya Docker istemediğiniz her yerde)
bare-metal sağlama (provisioning) ipuçları bildirin. Bunlar Omnitron'a
hedef konakta servisi nasıl kuracağını / bulacağını / doğrulayacağını söyler:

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

Yönetmediğiniz bir harici konak için `external: { host, ports }` içeren bir
yığın `serviceOverride` tanımını tercih edin (aşağıya bakın) — bu, sağlamayı
devre dışı bırakır ve yalnızca bağlantıyı kurar.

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

Burada bir servis keşfi katmanı yoktur (`consul` / `k8s` sağlayıcısı
bulunmaz) — bare-metal yapılandırması kurulumu + disk üzerindeki düzeni
tanımlar. Canlı harici uç noktalar `serviceOverrides.external` üzerinden
bağlanır.

### Konak paketlerini izleme {#tracking-host-packages}

Konak bağımlılıklarını, bunları tüketen bare-metal varyantı altında bildirin. Örneğin, bir sistem Tor vekil sunucusu kullanan bir servis, konak dağıtımı için kararlı sürümü izleyebilir.

```json
{
  "apt": {
    "latest": ["tor", "tor-geoipdb"],
    "repository": "https://deb.torproject.org/torproject.org"
  }
}
```

İsteğe bağlı HTTPS deposu, kendi `<VERSION_CODENAME>/main` ikili kanalını seçer. Bunu düğüm üzerinde kapsamı belirlenmiş bir `Signed-By` anahtarıyla yapılandırın. Depo belirtilmezse, aday sürümü konağın APT ilkesi seçer. `Requires=tor@default.service` gibi bir systemd bağımlılığı servisleri sıralar ve paket sürümü kısıtlaması taşımaz.

`omnitron infra inspect <project>/<stack>` yerel dizinleri okur ve kurulu ile aday sürümleri, paket bekletmelerini (holds) ve kaynak uyuşmazlıklarını raporlar. Yöneticiler aynı kanıtları Console içinde **Stacks → Diagnose → Inspect hosts** altında okuyabilir. Yığın sağlaması, sürümleri çözümlemeden önce ayrıcalıksız, özel bir `0700` APT durum dizininde paket listelerini yeniler. Önizleme, yeni geçişli bağımlılıkları listeler. Sağlama, seçimi yeniden denetler ve kaldırmaları, sürüm düşürmeleri, diğer kurulu paketlerdeki değişiklikleri veya değişmiş bir bağımlılık kümesini reddeder. Paket bakımcısı betikleri servisleri yeniden başlatabilir; bu nedenle canlı bir yükseltmeyi bir bakım penceresi içinde gözden geçirin. Paket denetimleri inceleme ve sağlama sırasında çalışır. Dağıtımlar arasında güncellemelere ihtiyaç duyduğunuzda konakta zamanlanmış yama bakımı yapılandırın.

Dağıtım paketleri yerine doğrulanmış arşivler olarak sunulan bare-metal servisler için `binaryRelease` (`name`, `version`, `executables` ve `url`, `sha256` ile isteğe bağlı `directory` içeren mimari bazlı `archives[arch]`) bildirin. Sağlama, arşiv özetini doğrular ve yürütülebilir dosyaları konağın Python 3.9+ doğrulayıcısını kullanarak `/opt/omnitron/binaries/<name>/<version>` altına çıkarır.

Docker `tor` ön ayarının ayrı bir paket yaşam döngüsü vardır. Alpine 3.24 giriş noktası, konteynerde halihazırda bir paket kurulu olduğu durumlar da dahil olmak üzere başlangıçta Tor'u kararlı daldan çözümler. Çalışan işlemler yeniden başlatılana kadar mevcut ikili dosyalarını korur. Sistem vekil sunucusunu ve onion ağ geçidini bağımsız olarak inceleyin.

## Konteyner durumu {#container-state}

`OmnitronInfra` RPC servisi şunları dışa aktarır:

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

`omnitron infra status` / `omnitron infra ps` komutları bunu yazdırır.

Sağlık durumu yalnızca konteyner `running` durumundayken güncel bir Docker
yoklamasıdır (probe). Durdurulmuş, duraklatılmış veya yeniden başlatılmakta olan
bir konteyner yaşam döngüsü durumunu ve `health: none` bilgisini raporlar;
Docker'ın önceki çalıştırmadan kaydettiği yoklama güncel bir karar olarak
yeniden kullanılmaz. `IStackInfraStatus['services'][name]` üzerindeki `startedAt`
ve `healthCheck` (`{ completedAt, exitCode }`) alanları yalnızca konteyner
`running` durumundaysa, `exitCode` güvenli bir tam sayıysa ve nanosaniye
duyarlıklı karşılaştırma `completedAt >= startedAt` koşulunu doğruluyorsa
doldurulur — daha önceki bir konteyner örneğinden kalan yoklamalar aynı milisaniye
içinde olsalar bile atılır. `healthCheck`, tamamlanan son yerel yoklama için
tanılayıcı meta veridir (toplu `health` değerinden ayrıdır ve daha yeni bir
yoklama tamamlanmadığı sürece sorgular arasında tekrarlanabilir). Koruma kabulü
ve `doctor` (`infra.health-probe`), güncel yerel yoklamaları zorunlu kılar:
mevcut `(containerId, startedAt)` için tamamlanan son yoklama eksik, bayat
(varsayılan olarak 60 saniyeden veya `interval + timeout` süresinden eski) veya
başarısız (`exitCode !== 0` ya da `failingStreak > 0`) ise Docker'ın toplu
`healthy` dizesi artık yeterli değildir; koruma ön denetimi `probe-unverified`
ile engelleme yapar. Çıkış hataları, OOM sonlandırmaları ve nedenleri `error`
alanında erişilebilir kalır. Aynı okuma; CLI, Console (**Not ready**) ve
topolojiyi besler.

Yerel bir Docker arka plan programı (daemon) yeniden başlatıldıktan sonra,
`255` çıkış koduyla sonlanan korunmuş `always`/`unless-stopped` konteynerler,
bir kardeş konteyner iki dakika içinde yeniden başlatıldığında otomatik olarak
kurtarılır ve yeniden yüklenen bir checkout ağ geçidi, bağlanmış dizin ağaçlarını
ve Lua baytlarını yeni işçilere karşı doğrular (eski arka uçlar arasında köprü
kurmak için `omnitron stack revalidate --checkout-restart` veya
`xec update revalidate` kullanın).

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

Uzlaştırıcı her 30 saniyede bir ve ayrıca talep üzerine (`omnitron infra up` /
`infra down`) çalışır.

### Değişen bildirimlerin uygulanması {#applying-changed-declarations}

Bir projenin yapılandırması yeniden okunduktan sonra, durdurulmuş veya başarısız olmuş
yığınının başlatılması mevcut altyapı bildirimini yeniden çözümler. Yerel yönetici ve
alıcı düğüm bu planı aynı sağlama (provisioning) yolu üzerinden uygular. Mevcut bir
gözlemci (observer) yeniden kullanılır; ilk bildirimi kalıcı bir önbellek değildir. Halihazırda
çalışan bir yığını başlatmak eşgüçlü (idempotent) kalır ve yapılandırma değişikliklerini dağıtmaz.

Değişen bir imaj, ortam değişkeni, bağlama (mount), komut veya yerel sağlık kontrolü
normal spesifikasyon uzlaştırmasından geçer. Yalnızca etkilenen konteynerler yeniden oluşturulur;
değişmeyen servisler yerel kimliklerini korur. Adlandırılmış birimler (named volumes) yerinde kalır.
Veritabanı veya bucket kurulumunun değiştirilmesi, konteyner spesifikasyonu değişmemiş olsa bile
önceki hazırlık sonucunu geçersiz kılar ve zorunlu kurulumun yeniden başarılı olması gerekir.
Konteyner değiştirme işlemi etkilenen servisi kesintiye uğratabilir: değişen bir bildirimi
uygulamadan önce bu kesintiyi planlayın ve veri/şema uyumluluğunu doğrulayın.

Önceki tanım değiştirilmeden önce adayın tamamı çözümlenir. Önceki sağlık taramaları,
yerel uzlaştırma ve uç nokta temizliği önce tamamlanır (drain). Eşzamanlı sağlama,
durdurma, sahiplik yenileme veya arka uç devri (backend handoff), aynı yığın için çakışan
bir işlemi sessizce onaylayamaz. Başarısız bir yeniden deneme, tanılama ve yeniden deneme
için gözlemciyi ve kabul edilmiş istenen durumu korur. Geçersiz çözümleme önceki tanımı
bozulmadan bırakır.

Bir bildirimi kaldırmak gözlemcisini serbest bırakır; söz konusu konteyneri veya verilerini
**silmez**. Açık kaldırma işlemi yine de yığının sahip olduğu kaynaklar için olağan gözden
geçirilmiş durdurma yolunu gerektirir. Yalnızca izlemeye yönelik sahiplik yenileme de ayrı
kalır: korunan bir konteynerin spesifikasyonunu değiştiremez.

Yerel yeniden yapılandırmayı, eşgüçlü yeniden denemeyi ve korunan bir birim işaretçisiyle
(volume sentinel) gözden geçirilmiş durdurma/başlatmayı sınamak için derleme sonrasında
`apps/omnitron` dizininden `node test/runtime/stack-infrastructure-reconfiguration.mjs dist receipt.json`
komutunu çalıştırın. Test düzeneği önbelleğe alınmış `alpine:3.24` imajından iki izole
konteyner kullanır, hiçbir port yayımlamaz ve doğrulamadan sonra yalnızca kendi konteynerlerini
ve geçici birimini kaldırır.

### Durdurduğunuz bir konteyner geri gelir {#a-container-you-stopped-comes-back}

Operatörlerin ilk karşılaştığı dal budur ve başka bir şeyle karıştırılması
kolaydır. **Bildirilmiş ancak çalışmayan bir servis bir döngü adımı (tick) içinde
yeniden başlatılır** — durdurduktan en fazla 30 saniye sonra `docker stop` geri
alınmış gibi görünür. Arka plan servisi günlük kaydına `Service not running — auto-restarting` yazar.

Altyapıya karşı bir kesintiyi yeniden oluşturmaya çalışmadan önce şunu bilmekte
fayda var: `docker stop sample-dev-redis` servisi kapalı tutmak yerine yalnızca bir
sonraki uzlaştırma adımına kadar sürer. Konteynerin kendi `RestartCount` değeri
`0` olarak kalır — bunu Docker yapmamıştır — buna karşın `StartedAt` değeri ilerler;
bunu bir Docker yeniden başlatma politikasından bu şekilde ayırt edersiniz. Bir servisi
kapalı tutmak için onu `omnitron infra down` üzerinden durdurun (bu, uzlaştırıcının
düzelttiği bir sapma değil, bildirilmiş bir niyettir) ya da arka plan servisinin
yönetmediği geçici bir konteyner çalıştırın.

### Denemeyi ne zaman bırakır {#when-it-stops-trying}

Başarısız bir yeniden başlatma üstel geri çekilmeye (exponential backoff) girer: 30 saniye
ile başlar ve 15 dakikalık tavana kadar iki katına çıkar. Çalışan **sağlıksız** (unhealthy)
bir konteynerin kurtarılması da aynı gecikmeyi kullanır ve yeni konteyneri henüz sağlıklı
hale gelmemiş başarılı bir oluşturma işlemi dahil her yeniden oluşturma girişimini sayar.
`starting`, bilinmeyen sağlık durumu ve başarılı bir oluşturma çağrısı kurtarma olarak kabul
edilmez. Başarısız olmuş zorunlu bir kurulumu bulunmayan ve `healthy` olarak gözlemlenen
(veya yerel yoklama bildirmeyen) çalışan bir konteyner gecikmeyi sıfırlar.
Geri çekilme, arka plan servisinin tanılama günlüğünde görünür kalır.

Sağlıksız konteyner kurtarma işlemi aşağıdakilerin tümünü gerektirir:

- Aynı tam konteyner kimliği ve `StartedAt` için tamamlanmış, başarısız olmuş farklı
  Docker yoklamaları; önbelleğe alınmış tek bir sonucu yeniden okumak başka bir
  başarısızlık sayılmaz.
- Söz konusu sağlıksız örneğin ilk geçerli gözleminden bu yana en az 60 saniye geçmiş
  olması ve bu sürenin sonunda veya sonrasında yeni bir başarısızlık gerçekleşmesi.
- 60 saniyeden eski olmayan, gelecek tarihli veya mevcut konteyner başlangıcından önce
  tarihlenmemiş bir son yoklama. Eksik veya geçersiz yerel kanıt konteyneri yerinde
  bırakır ve kurtarmanın neden beklediğini günlüğe kaydeder.
- Süresi dolmuş bir yeniden deneme gecikmesi ve kaldırmadan hemen önce yapılmış taze
  bir yerel inceleme. İyileşmiş, yeniden başlatılmış veya değiştirilmiş bir konteyner
  bu kararı iptal eder.

Docker'ın kendi `restarting` durumu yerel yeniden başlatma politikasına bırakılır.
Otomatik sağlık kurtarma ve olağan sağlama aynı konteyner bazlı değişiklik kilidini
(mutation lock) kullanır ve izleme sahipliği devredilmeden önce her ikisi de tamamlanır.
Yalnızca eşleşen Omnitron ayırma (allocation) etiketlerine sahip tam yerel kimlik
kaldırılabilir. Yoklama komutu çıktısı `healthCheck` alanının dışında tutulur; üst veri
yalnızca tamamlanma zamanını ve çıkış kodunu içerir, böylece komut çıktısı bu tanılama
alanı üzerinden sızamaz.

Arka uç devri (backend handoff) yerel başarısızlık kanıtlarını ve yeniden deneme
gecikmelerini korur. Daha eski bir anlık görüntünün içe aktarılması yeni bir doğrulama
penceresi başlatır: geçmiş yoklama sayıları ayrı başarısızlıkları kanıtlayamaz. Daha eski
bir arka uca geri dönüş (rollback) o sürümün kurtarma politikasını geri yükler; daha yeni
güvenlik garantilerini korumaz.

Docker'ın gerçek yoklama zaman damgalarını ve geçen ek süreyi doğrulamak için
derleme sonrasında `apps/omnitron` dizininden `node test/runtime/native-health-recovery.mjs dist`
komutunu çalıştırın. 0.25 CPU, 32 MiB bellek ile ağ, port veya birim olmadan tek bir
kullan-at konteynerde önbelleğe alınmış bir `alpine:3.24` imajı kullanır. En az 60 saniye
boyunca gerçek başarısızlığı ve kurtarmayı gözlemler, ardından yalnızca kendi konteynerini kaldırır.

## Hayalet uç nokta temizleyicisi {#phantom-endpoint-janitor}

Çöken veya kaldırılan uygulamalar durum deposunda (state store) bayat ortam
değişkeni enjeksiyonları bırakır. Hayalet temizleyici bunları süpürür:

- Yalnızca kaldırılan uygulamalar tarafından referans verilen uç noktalar → hayalet (phantom) olarak işaretlenir.
- Saklama penceresinden daha eski hayalet uç noktalar durum deposundan silinir.
- Açıkça talep edilmedikçe alttaki Docker konteynerleri kaldırılmaz
  (operatör verileri saklamak isteyebilir).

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

`:` işaretinden önceki dize şablonlarda kullanılan mantıksal addır;
`{ secret: 'X' }` ise arka plan servisinin şifreli gizli bilgi
deposundaki bir anahtara referans verir (`omnitron secret set X ...`). Gizli bilgiler
**enjeksiyon anında** çözümlenir — diske asla yazılmaz.

## Servis başına sağlık kontrolleri {#health-checks-per-service}

Sağlık kontrolü, iç içe geçmiş yoklama blokları kümesi değil,
tek bir ayrıştırılmış `{ type, target }` çiftidir:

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

Dört yoklama türü — `http`, `tcp`, `command` ve `jsonrpc` (JSON-RPC 2.0 arka plan
servisleri ve RPC düğümleri için). Altyapı geçidi, bağımlı uygulamalar için başlatma
geçidini ne zaman açacağına karar vermek amacıyla bunları kullanır.

### Sınırlı JSON-RPC yoklamaları ve özel yoklama hesapları {#bounded-jsonrpc-probes}

JSON-RPC sağlık kontrolleri, siz `boundedProbe: true` seçeneğini etkinleştirmedikçe
mevcut `CMD-SHELL` komutunu ve `containerSpecHash` değerini korur (açıkça tanımlanmış
bir `docker.healthCheck` her zaman önceliklidir). `boundedProbe` ayarını değiştirmek
değiştirilemez Docker sağlık kontrolünü değiştirir ve her iki yönde de gözden geçirilmiş
konteyner değişimi gerektirir (`--infrastructure preserve` spesifikasyon uyuşmazlıklarını reddeder):

- **Bütçelenmiş zaman aşımları ve güvenli `curl` bayrakları:** Dış Docker `timeout >= 2ms`
  gerektirir (varsayılan `'10s'`). Omnitron toplam aktarım süresini Docker zaman aşımının %80'i,
  bağlantı zaman aşımını ise bunun yarısı olarak en fazla `2s` olacak şekilde bütçeler
  (en az `1ms`; örneğin `10s` → `2s` bağlantı, `8s` `--max-time`) ve
  `curl -q -sf --globoff --noproxy '*'` çalıştırır (`.curlrc`, proxy'ler ve URL globbing
  devre dışı bırakılır). `requireResult` olmadan dış kabuğu `exec curl ... --output /dev/null`
  ile değiştirir.
- **Sıkı JSON-RPC 2.0 doğrulaması (`requireResult: true`):** Konteyner içinde
  `boundedProbe: true`, `curl` 8.4+ ve `jq` gerektirir. Yanıt boyutunu
  `--max-filesize 65536` (64 KiB) ile sınırlar ve curl çıkış kodunun `0`, HTTP durumunun `200`
  olduğunu ve tek bir JSON-RPC 2.0 nesnesi döndüğünü (`jsonrpc == "2.0"`, `id == "health"`,
  `error` alanı yok, `has("result")`, `.result != null` — `false` ve `0` geçerlidir —
  ve sonlu sayılar) doğrular. `jq` eksikse yoklama başarısız olur; yoklama çıktısının
  sızmaması için yanıt gövdesi ve ayrıştırma hataları atılır.
- **Kasa (vault) üzerinden sağlanan yoklama kimlik bilgileri (`probeNetrcFile` / `probeNetrcAuth`):**
  Kimlik bilgilerini
  [`omnitron secret sync-probe-netrc <name> --key <key>`](./cli.md#secrets-encrypted-at-rest)
  ile sağlayın veya döndürün; bu komut `$OMNITRON_HOME/probe-netrc/<name>/health.netrc`
  dosyasını yazar (`0700` dizininde `0600` izinleriyle). `docker.volumes` içinde **üst dizini**
  salt okunur olarak bağlayın (`readonly: true`; atomik döndürmeler sırasında eski inode'u
  sabitlediği için asla doğrudan dosya bağlaması yapmayın), ardından
  `probeNetrcFile: "<mountTarget>/health.netrc"`, `probeNetrcAuth: "basic" | "digest"`,
  `boundedProbe: true` değerlerini ayarlayın ve satır içi `auth` alanını kaldırın.
  Çerez tabanlı kimlik doğrulaması kullanan arka plan servisleri özel bir `command` veya
  `docker.healthCheck` gerektirir.

## API ağ geçidi entegrasyonu {#api-gateway-integration}

`gateway` yapılandırıldığında (ön tanımlı veya özel), Omnitron
`configDir` dizininizden ve otomatik oluşturulan upstream haritalarından
(`gateway-render.ts` ve `presets/gateway-openresty.ts` tarafından işlenir)
bir OpenResty yapılandırması oluşturur.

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

Bu, uygulama sürecinizin port değiştirebileceği ve operatör tarafından
yazılan nginx yapılandırmasının değişmeyeceği anlamına gelir — oluşturulan
upstream haritası her zaman güncel konumu işaret eder. Yerel Unix domain
soketlerine yönlendirme yaparken `GATEWAY_UPSTREAM_TRANSPORT=unix` ayarlayın;
Omnitron koşullu ana makine TCP güvenlik duvarı kurallarını yalnızca TCP
upstream'leri gerektirdiğinde açar.

## Konak sahipli genel ingress {#host-owned-public-ingress}

Çok kiracılı üretim Linux konakları için `OmnitronInfra`, uygulama yığınlarından ve arka plan programı (daemon) yeniden başlatmalarından bağımsız olarak tek bir genel OpenResty konteynerinin sahipliğini üstlenir. Bu konteyner özel `omnitron.host-ingress.*` etiketlerini taşır ve yığın kapatmalarının ya da olağan `infra down` işlemlerinin onu asla seçmemesi için `omnitron.managed`, proje ve yığın etiketlerini kasıtlı olarak dışarıda bırakır. Durum ve özel değişmez sertifika anlık görüntüleri `~/.omnitron/host-ingress` dizininde tutulur (kısıtlayıcı izinlerle yedekleyin); yayımlama işlemi `@sha256:...` özetiyle sabitlenmiş bir imaja karşı `--pull never`, bir Linux `flock` kilidi ve sınırlandırılmış konteyner limitleri (`1` çalışan, `1` CPU, `256 MiB` RAM, `64` PID, `64 MiB` tmpfs) kullanır.

Konağı bir kez yapılandırın (ayarlar yapılandırıldıktan sonra değişmezdir; denetim dinleyicisi yalnızca `127.0.0.1` adresine bağlanır):

```bash
omnitron --json infra ingress configure host.json
```

`host.json` dosyası `image` (`openresty/openresty@sha256:...`), `httpPort`, `httpsPort`, `controlPort`, `certificateRoot` ve `proxyPolicy` (`{ "mode": "cloudflare-only", "trustedCidrs": [...], "allowLoopbackProbes": false }` veya `{ "mode": "direct", "trustedCidrs": [] }`) alanlarını belirtir. Bilinmeyen HTTP konakları ve bilinmeyen TLS SNI değerleri reddedilir.

Uygulamalar rotaları, tam `(project, stack, app)` sahip demetiyle anahtarlanan karşılaştır-ve-değiştir (compare-and-swap) nesilleri üzerinden yayımlar (yalnızca ilk yayımlamada `expectedGeneration: null` kullanılır; üst akışlar değişmez `127.0.0.1` veya `::1` ile kısıtlıdır; `maxBodyBytes` varsayılan olarak `16 MiB` değerindedir ve `1–128 MiB` sınırlarına sahiptir):

| Komut | Etki |
| ----- | ---- |
| `omnitron --json infra ingress status` | Salt okunur durum: `generation`, `observedGeneration`, `applications`, `ownerRevisions`, `recoveryPending` |
| `omnitron --json infra ingress check <manifest>` | Salt okunur kabul denetimi (sahiplik, ayrılmış portlar, şema, sertifika SAN/anahtar eşleşmesi; `nativeConfigValidated: false` bildirir) |
| `omnitron --json infra ingress validate <manifest>` | `current` bağlantısını değiştirmeden değişmez hazırlık + gerçek `nginx -t` (`nativeConfigValidated: true`, `ownerRevision` döndürür) |
| `omnitron --json infra ingress apply <manifest>` | Atomik sembolik bağ yayımlaması + geri döngü (loopback) nesil onayı (`preparedOwnerRevision` ve ilk eski `takeover` geçişini destekler) |
| `omnitron --json infra ingress remove <manifest>` | Diğer kiracıları koruyarak tek bir `(project, stack, app)` sahibini kaldırır |
| `omnitron --json infra ingress restore <manifest>` | Diğer kiracıları etkilemeden tek bir sahibi `expectedGeneration` + `expectedOwnerRevision` koruması altında `fromGeneration` durumuna geri alır |
| `omnitron --json infra ingress rollback-takeover <manifest>` | İkinci bir kiracı katılmadan önce ilk 1. sıra eski kaynak (origin) devrini geri alır |
| `omnitron --json infra ingress recover` | Bir çökme sonrasında kesintiye uğramış yayımlama veya devralma günlüğünü tamamlar ya da geri alır |

Bir dağıtım sırasında diğer kiracıları rahatsız etmeden tek bir kiracıyı bakıma almak için alan adlarını, TLS ayarlarını ve `reservedPorts` değerlerini koruyup konumlarını `[{ "path": "/", "deny": 503 }]` ile değiştirin (`503`, `Retry-After: 60`, `Cache-Control: no-store` yanıtı verir). Uygulama sahipli bir konak ağı kaynağından ilk geçiş için ilk `validate`/`apply` çağrısında bir `takeover` tanımlayıcısı (`containerId`, `containerName`, `expectedLabels` ve sabitlenmiş yaprak DER `certificateSha256` yoklaması) sağlayın; `stack start --infrastructure preserve --dry-run` doğrulanmış önceki örneği `retainedIngress` altında izler. Tam bir `stack stop` işlemi, rotaları geri çekildikten sonra sonraki hizmet veren nesli, etkin konak vekilini ve emekliye ayrılmış önceki kimliği doğrulayıp tamamlanmamış bir durdurma sırasında otomatik yeniden oluşturmayı engelleyerek özgün projeyi kaldırmayı tamamlayabilir. Bkz. [HOST-INGRESS.md](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/HOST-INGRESS.md).

## Depolama kökleri ve toplu rezervasyonlar {#storage-roots-and-batch-reservations}

Yerel birimleri veya MinIO nesne depolamasını büyüten uzun süreli işler, boş disk alanı için yarışmak yerine denetleyici sahipli SQLite rezervasyonları aracılığıyla kapasite koordinasyonu yapabilir. VM imajları, yedekleyici depolama ve geçici çalışma (scratch) dizinleri için örneğe yerel dosya sistemi kimliklerini (`device` + `inode`) `omnitron storage roots [--vm <path>] [--backing <path>] [--scratch <path>] [--native] (--check | --review <digest>)` komutuyla kaydedin (başlangıç değerleri `OMNITRON_STORAGE_VM_ROOT`, `OMNITRON_STORAGE_BACKING_ROOT` ve `OMNITRON_STORAGE_SCRATCH_ROOT` üzerinden beslenebilir, `SavedDaemonConfig.storageRoots` altında kalıcı hale getirilir ve RPC arka plan programı ayarlarında asla dışa açılmaz). Sanal depolama kökleri yapılandırılmış yönetilen bir ana arka plan programında aynı kökler [denetleyici metrikleri rezerv korumasını](./observability.md#metric-persistence-and-confirmation) da etkinleştirir.

İki genel alt yol, paylaşılan kabul ve bütçe yardımcılarını dışa açar:

- **`@omnitron-dev/omnitron/storage-batch`** (`runStorageBatch`,
  `bindStorageJob`, `openStorageJournal`, `StorageJournalFullError`) — paylaşılan
  aygıtlar, bağlama noktası başına sınırlar ve VM/yedekleyici/geçici kökleri
  genelinde en yüksek büyümeyi rezerve eder (`minio-data` üzerinde `2x` büyümeyi
  hesaba katarak), her toplu işi güncel bir gözleme karşı gönderir
  (`OmnitronInfra.observeStorage`, `reserveStorage`, `submitStorage`,
  `settleStorage`) ve bekleyen biletleri denetleyici yeniden başlatmaları
  boyunca korur. Kapasiteyi serbest bırakmadan önce
  `submitStorage`/`settleStorage` üzerinde tam bilet eşitliği ve mevcut sahip
  ile topolojiyle eşleşen güncel bir yazma sonrası gözlemi
  (`settleStorage({ ticket, outcome, snapshot })`) zorunlu kılmak için
  `StorageBatch` üzerinde `observedSettlement: true` geçirin (eski bir
  denetleyici döndürülen kiralamada `observedSettlement: true` alanını
  dışarıda bırakırsa `runStorageBatch`, korumasız bir yazma işlemine geri dönmek
  yerine gönderilmemiş rezervasyonu iptal eder ve `{ state: 'reconcile', batch }`
  döndürür). Kayıp bir yanıttan sonra yeniden kapatmadan veya göndermeden önce
  `OmnitronInfra.storageStatus` üzerinden mutabakat yapın.
- **`@omnitron-dev/omnitron/runtime-space`** (`runtimeReserveBytes`,
  `minioHeadroom`, `storageMargin`) — dosya sistemi başına rezervi (1–8 GiB
  aralığına sıkıştırılmış 1/64 kapasite) ve MinIO yazma payını (bilinmeyen
  boyutlu parçalar için %1 taban artı 1 GiB veya bilinen boyutlu parçalar için
  `2x`) hesaplar. Console **Containers → Check space** ekranı ve
  `omnitron doctor --volumes-only` komutu aynı payları okur.

### Güvenilir depolama işleri ve sınırlandırılmış yerel günlük {#trusted-storage-jobs}

Çalışan çökmelerini çift yürütme yapmadan veya rezerve edilmiş kapasiteyi erken serbest bırakmadan atlatması gereken güvenilir zamanlayıcılar için `openStorageJournal` ile `bindStorageJob` bileşenlerini eşleştirin (bkz. [storage-jobs.md](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/docs/storage-jobs.md)):

- **İlke sabitleme (`StorageJobPolicy`)**: `project`, `stack`, `job`,
  `expectedOwner`, en fazla `32` benzersiz `(service, role)` hedefi (`role`
  değeri `'postgres-data' | 'postgres-wal' | 'minio-data'` içinde, 64 onaltılık
  basamaklı `containerId`, `startedAt`, mutlak `mount`, pozitif `maxBytes`) ve
  isteğe bağlı `maxScratchBytes` değerlerini sabitler. Herhangi bir
  `'postgres-data'` sabitlemesi aynı `service` için eşleşen bir `'postgres-wal'`
  sabitlemesi gerektirir (ve tersi de geçerlidir).
- **Çalışma zamanı ve dosya sistemi değişmezleri (`openStorageJournal`)**:
  `node:sqlite` modülünü tembel olarak yükler ve **`enableDefensive` ile
  `StatementSync.prototype.iterate` özelliklerine sahip POSIX + `node:sqlite`**
  gerektirir (test edilen temel sürüm: **Node.js 24.13.0**). Günlük yolu,
  `process.getuid()` sahipliğindeki `0700` izinli bir dizinin içinde sembolik
  bağ içermeyen kanonik bir yol olmalı; `0600` izinli tek bağlantılı bir
  dosyaya (`umask 077` önerilir) ve SQLite dışında saklanan kararlı 32 baytlık
  bir `integrityKey` anahtarına (`close()` çağrısında sıfırlanır) sahip
  olmalıdır. Sağlama sırasında `create: true` seçeneğini **bir kez** geçirin
  ve olağan başlatmalarda hariç tutun. Tüm üst veriler ve yuva başına kayıtlar
  sabit genişlikte doldurulur ve HMAC-SHA256 ile mühürlenir; böylece sonlandırma
  güncellemeleri kapasite sınırında veritabanını asla büyütmez ve diskte düz
  metin iş kimlikleri, sahipler, bağlama noktaları veya özetler yer almaz.
- **Sınırlandırılmış kapasite (`StorageJournalFullError`)**: `maxEntries`
  varsayılan olarak ömür boyu `1024` kimliktir (kapatılmış ve geri alınmış
  girdiler dahil). `store.capacity()`, `{ limit, used, remaining,
  maxDatabaseBytes, settlementReserveBytes, quotaBytes }` değerlerini bildirir
  — `maxEntries = 1024` iken `maxDatabaseBytes` değeri `8.25 MiB`
  (`(maxEntries + 32) * 8192`), `settlementReserveBytes` değeri `17.5 MiB`
  (`2 * maxDatabaseBytes + 1 MiB`) ve `quotaBytes` değeri `25.75 MiB` olur.
  Kimlik bütçesinin veya dosya sistemi kotasının tükenmesi
  `StorageJournalFullError` (`code: 'STORAGE_JOURNAL_FULL'`,
  `reason: 'limit' | 'storage'`) hatasını fırlatır.
- **Yürütmeye karşı kurtarma**: `store.approve(approval)` çağrısını yalnızca
  daha önce görülmemiş yetkili bir işlem için yapın, döndürülen
  `StorageJobKey` değerini kalıcı hale getirin ve `jobs.run(key.id)`
  çalıştırın. `run(id)`, `observedSettlement: true` kullanır, tek kalıcı
  kapatma hakkını tüketmeden önce mevcut sahibi ve makbuzu doğrular (son
  makbuz okunurken erişim süresi dolarsa kapatma uygunluğunu korur) ve
  belirsiz herhangi bir sonuçta `{ state: 'reconcile', batch }` döndürür.
  Yeniden başlatma sonrasında günlüğü `create: true` olmadan yeniden açın,
  `store.matchesApproval(reconstructed, savedKey)` doğrulamasını yapın ve
  `jobs.reconcile(savedKey.id)` çağırın — `reconcile` asla yeni iş rezerve
  etmez, göndermez veya yürütmez ve asla `approve()` çağırmaz.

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

Bir yığını eski konak sahipli altyapıdan (`postgres`, `minio`, `nominatim`) geçirirken `OmnitronRetainedBindings` (`omnitron retained-bindings`), yerel Unix soketi üzerinden çift taraflı Ed25519 + X25519 ECDH-ES/A256GCM mühürleme kullanan açık bir emanetçi protokolü olarak çalışır:

| Komut | Etki |
| ----- | ---- |
| `omnitron retained-bindings identity` | Çift taraflı mühürleme için emanetçi genel anahtar kimliğini yazdırır |
| `omnitron retained-bindings approve <ticket> --expect <sha> --declaration <file> [--comparison <file>] [--options <file>]` | İncelenmiş bir eski bağlama biletini tam bildirim özetine göre onaylar |
| `omnitron retained-bindings apply <id> --expect <sha> (--source-approval <file> \| --capsule <file>) --out <new-file>` | Onaylanmış bir bağlama kapsülünü mühürler veya yeni bir çıktı dosyasına uygular |
| `omnitron retained-bindings revoke <id> --expect <sha>` | Daha önce onaylanmış bir bağlama biletini iptal eder |

## CLI yüzeyi {#cli-surface}

| Komut | Etki |
| ----- | ---- |
| `omnitron infra up` | Tüm altyapıyı sağlar |
| `omnitron infra down` | Sahiplenilen tekil konteynerleri gözlemlenen Docker kimliklerine göre durdurur ve kaldırır. Birimleri korunur. Eski `--volumes` bayrağı hata döndürür. |
| `omnitron infra status [--stack <project>/<stack>]` (`ps`) | Yerel konak envanteri veya seçili yığının gözlemlenen konteynerleri ve kurulumu |
| `omnitron infra logs [service] [-f] [-n N]` | Konteyner günlüklerini canlı izler |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Yerel yığının PostgreSQL kabuğunu açar veya SQL komutunu bir kez çalıştırır. Komut istemci çıkış durumunu döndürür. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Yerel yığının Redis kabuğunu açar veya seçili veritabanında bir Redis komutu yürütür. |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | Kayıtlı bir yığın için geçişleri inceler, yürütür veya denetler (`--release --ledger` ile hazırlanmış yerel sürüm geçişleri dahil) ya da tekil çalışma alanı geçiş betiklerini bağımlılık sırasıyla çalıştırır. Bkz. [Veritabanı geçişleri](./migrations.md#preview-and-diagnosis). |
| `omnitron infra reset --yes` | Sahiplenilen tekil konteynerleri yeniden oluşturur ve mevcut birimlerini yeniden kullanır. |

Bir konakta birden fazla yığın aynı servise sahip olduğunda sahip olan yığını açıkça seçin. CLI, proje ve yığın etiketlerini eşleştirir ve incelenen konteyneri kimliğine göre açar. Kapsamlı bir uygulama veritabanının eksik olması komutu hatayla sonlandırır. Uzaktaki bir yığın için düğümünde bir terminal açın ve komutu orada çalıştırın.

```bash
omnitron infra psql payments --stack sample/dev -c 'SELECT current_database()'
omnitron infra redis-cli --stack sample/dev --db 3 XLEN orders
```

→ Tam başvuru: [CLI / Altyapı](./cli.md#infrastructure).

## Hata modları {#failure-modes}

| Belirti | Neden | Çözüm |
| ------- | ----- | ----- |
| Uygulama "waiting for infrastructure" durumunda takılı kaldı | Kritik servis sağlıksız veya zaman aşımına uğruyor | Kontrol etmek için `omnitron infra status`; `startupTimeout` değerini artırın |
| `omnitron infra up` port çakışması bildiriyor | İki yığın (stack) aynı port için yarışıyor | Yığın ayarlarında `portOffsets` kullanın |
| Uzlaştırıcı (reconciler) konteyneri sürekli yeniden oluşturuyor | İmaj değişmiş ancak önbellek güncel değil | `docker pull` veya `omnitron infra reset` |
| Uygulamada hayalet ortam değişkenleri | Eski servis bildirimi temizlenmemiş | Hayalet temizleyici (phantom janitor) otomatik olarak halleder; saklama penceresinden sonra yeniden çalıştırın |
| Sağlık kontrolü geçiyor ancak uygulama bağlanamıyor | Ağ güvenlik duvarı / Docker ağ uyumsuzluğu | Konteynerin doğru ağda olduğunu doğrulayın; `omnitron infra logs <service>` çıktısını kontrol edin |

## Anti-pattern'ler {#anti-patterns}

- **`DATABASE_URL` değerini uygulama koduna sabit kodlamak.** Alt sistemin
  bütün amacı bunu enjekte etmektir. `process.env.DATABASE_URL` üzerinden okuyun.
- **Temel servislerde `critical: true` ayarını atlamak.** Bu olmadan
  uygulama veritabanı hazır hale gelmeden başlar ve sert bir şekilde
  çöker. Varsayılan değer `true` şeklindedir; olduğu gibi bırakın.
- **DB ofsetleri olmadan dev ve staging arasında aynı `redis` örneğini
  paylaşmak.** Anahtar alanları (keyspace) çakışır. `portOffsets` ve
  `redisDbOffset` kullanın.
- **Bir veritabanını temizlemek için konteyner sıfırlama kullanmak.** Sıfırlama işlemi adlandırılmış birimleri (named volume) korur. İçeriğini değiştirmek için veritabanının kendi gözden geçirilmiş bakım prosedürünü kullanın.
- **Gizli bilgileri (secret) ortam şablonlarına değişmez değer olarak gömmek.**
  `${secret:X}` şablonunu kullanın; arka plan servisi (daemon) şifreyi enjeksiyon sırasında çözer.
- **Çözümleyiciyi (resolver) atlayıp Docker compose dosyasını elle yazmak.**
  `omnitron.config.ts` dosyasından sapmalar uzlaştırıcının (reconciler) sürekli yeniden döngüye girmesine (thrashing) neden olur.

## Sağlama öncesi hazırlık {#readiness-before-provisioning}

Bir ortamı başlatmadan önce `omnitron stack diagnose <project> <stack>` komutunu veya **Stacks → Diagnose** seçeneğini
kullanın. Bu bir gözlem işlemidir, uygulama kancalarının (hook) deneme çalıştırması (dry-run) değildir.
Port ayırmadan veya yeni bir sahip kaydetmeden, sağlama (provisioning) ile aynı çözümleyiciyi
kullanarak yerel altyapı planını çözümler.

Otomatik olarak çıkarılan veritabanı ve bucket gereksinimleri, açıkça yapılan port
veya kimlik bilgisi geçersiz kılmalarından (override) sonra da korunur. Aynı konteyner için çakışan bildirimler,
ilk uygulamanın belirtimini sessizce seçmek yerine planı reddeder.
Geçersiz bir servis ön ayarı (preset), farklı bir eski plana geri dönmek yerine çözümlemede başarısız olur.
Kapsam için [Console hazırlık raporları](./console.md#stacks) sayfasına ve
otomasyon için [CLI çıkış kodları](./cli.md#stack-management) bölümüne bakın.

## Ayrıca bakınız {#see-also}

- [Yapılandırma](./configuration.md) — `infrastructure: { ... }` tanımının bulunduğu yer
- [CLI](./cli.md#infrastructure) — `omnitron infra ...`
- [Servisler referansı](./services-reference.md) — `OmnitronInfra` yöntemleri
- [Mimari](./architecture.md#infrastructure-subsystem) — bu bileşenin konumlandığı yer
