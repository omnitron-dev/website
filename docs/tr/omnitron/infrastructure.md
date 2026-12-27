---
sidebar_position: 8
id: "tr/omnitron/infrastructure"
slug: "/tr/docs/omnitron/infrastructure"
title: "Altyapı"
description: "Postgres / Redis / S3 / özel konteynerlerin bildirimsel olarak sağlanması."
locale: "tr"
canonicalId: "omnitron/infrastructure"
canonicalSha256: "17cb9103432824e6"
---

# Altyapı {#infrastructure}

Omnitron, altyapıyı **uygulamalarınızın bildirimsel bağımlılıkları** olarak ele
alır. Bir uygulama neye ihtiyacı olduğunu bildirir (bir Postgres veritabanı,
bir Redis örneği, özel bir blokzincir daemon'ı veya başka herhangi bir şey).
Sahip olan yığın (stack), eksik servisleri sağlar, bağlantı parametrelerini çözümler
ve bunları uygulama başlatılırken enjekte eder. Bir düğüm tahsisi (node allocation)
veya harici olarak yönetilen bir yığın ise bu servislerin yeni bir kopyasını
sağlamadan açık bağlantı ayarlarını kullanır.

Yerleşimleri ve bağlamaları incelemek için [topoloji çalışma alanını](./topology.md)
kullanın. Düğümler arası onarım, kaynak duyarlı yerleşim ve veri kurtarma işlemleri
[kontrol düzlemi tasarımını](./resilient-control-plane.md) izler; tek başına bir
konteyner sağlamak bu garantileri uygulamaz.

`apps/omnitron/src/infrastructure/` dizinine göre doğrulanmıştır:

:::filetree{title="infrastructure/"}
- `infrastructure.service.ts` — orkestratör servisi
- `service-resolver.ts` — yığın başına doğru sağlayıcıyı seçer
- `container-runtime.ts` — Docker sağlayıcısı
- `stack-infra-manager.ts` — yığın başına yaşam döngüsü
- `server-registry.ts` — bare-metal bağlantı kayıt defteri
- `config-normalizer.ts` — şema doğrulama
- `host-ingress.service.ts` — paylaşılan ana makine giriş (ingress) yaşam döngüsü
- `host-ingress-config.ts` — ana makine ağ geçidi yapılandırması
- `infrastructure-gate.ts` — hazırlık bariyeri (bağımlılıklar sağlıklı olana kadar uygulama başlangıcını engeller)
- `phantom-endpoint-janitor.ts` — geçersiz çözümlemeleri temizler
- `presets/` — yerleşik ön ayarlar (postgres, redis, minio, openresty, tor)
- `runtime/` — sağlayıcı çalışma zamanı sözleşmeleri
- `types.ts` — genel türler
:::

## İki bildirim katmanı {#two-layers-of-declaration}

| Katman | Ne bildirirsiniz | Nerede |
| ------ | ---------------- | ------ |
| **Ekosistem** | Tüm proje için hangi servislerin mevcut olduğu | `omnitron.config.ts` → `infrastructure: { ... }` |
| **Uygulama** | Bu belirli uygulamanın neye ihtiyacı olduğu | `config/default.json` → `omnitron: { ... }` |

Ekosistem katmanı "5432 portunda şu veritabanlarıyla Postgres çalıştırıyoruz"
der; uygulama katmanı ise "şu ortam değişkenleriyle `main` veritabanına
erişmem gerekiyor" der. Çözümleyici (resolver) bu ikisini birbirine bağlar.

## Altyapı sahipliği {#infrastructure-ownership}

Bağımlılık keşfi, bir uygulamanın neye ihtiyacı olduğunu yanıtlar. Her düğüme bu
bağımlılığı sağlama veya migrasyonlarını çalıştırma izni vermez. Bir yığının
`infrastructureOwnership` alanı bu sorumluluğu bildirir:

| Mod | Sorumluluk |
| --- | --- |
| `stack` (varsayılan) | Yığın, keşfedilen gereksinimleri altyapı bildirimleriyle birleştirir, servisleri sağlar ve migrasyonların sahipliğini üstlenir |
| `controller` | Oluşturulan yerel bir düğüm tahsisi, uygulamaları denetleyici tarafından sağlanan bağlantı ayarlarını kullanarak başlatır; `managedOrigin` alanı kaynak projeyi/yığını tanımlar |
| `external` | Yığın, uygulamaları açıkça yapılandırılmış mevcut servislere karşı başlatır; sağlama ve migrasyonların sorumluluğu harici bir operatöre aittir |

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

Kaynak yığının altyapısından denetleyici sorumlu olmaya devam eder. Düğüm tahsisinin
yeniden başlatılması, uygulama gereksinimlerini yeni `sample/deployed` konteynerleri
olarak yeniden yorumlamamalı, varsayılan veritabanı/Redis uç noktalarını koymamalı
veya migrasyonları yeniden çalıştırmamalıdır. Oluşturulan tahsis, çözümlenmiş
uygulama yapılandırmasını ve açık kaynak bağlamasını korur. Bu durum Omnitron'un
sağlama ve migrasyon aşamalarını yönetir; uygulamanın kendi sahip olduğu başlangıç
kancaları (startup hooks) hâlâ uygulamanın kendi yapılandırmasını izler ve aynı
sahiplik politikasına uymalıdır.

Sahip olmayan modlar yalnızca yerel uygulama tahsisleri için geçerlidir;
denetleyicinin uzak/küme (remote/cluster) yığını için geçerli değildir. Yığın
düzeyindeki altyapı bildirimlerini ve `serviceOverrides` tanımlarını reddeder,
diğer yığınlara ait ekosistem varsayılanlarını yok sayarlar; uygulama bağlantılarını
açıkça belirtin. Sahip olan bir yığın, yalnızca bazı bağımlılıklar harici olduğunda
servis bazında harici geçersiz kılmaları (overrides) kullanmaya devam edebilir.
Sahiplik tanılamaları bu durumları erişilemeyen bir Docker daemon'ından ayırt eder.
Harici hazırlık durumu, uç nokta erişilebilirliği, kimlik bilgileri ve şema uygun
kontrollerle doğrulanana kadar **bilinmiyor** olarak kalır; sağlamayı atlamak bir
veritabanının hazır olduğunun kanıtı değildir.

Bir yığın sahip olmayan duruma geçtiğinde, sahiplik yenilemesi artık geçersiz olan
süreç içi izleyicileri (in-process monitors) serbest bırakabilir. Konteynerleri
durdurmaz veya kaldırmaz, birimleri (volumes) değiştirmez ya da migrasyonları
çalıştırmaz. `managedOrigin` içeren ancak açık bir sahiplik modu bulunmayan eski bir
tahsis, göç ettirilene (migrated) kadar güvenli hata (fail closed) verir. Bağlanmamış
eski bir oluşturulmuş yapılandırma adından tanınamaz; denetlenmiş bir kaynak
bağlaması ve uyumlu bir çalışma zamanı gerektirir. Yeni oluşturucu, çalışmakta olan
düğümleri geriye dönük olarak düzeltmez.

`--keep-infrastructure` ile yapılan bir bakım durdurması da kalıcı bir koruma
politikası saklar. Gözden geçirilmiş koruma başlatması (preservation start),
sağlama yapmadan ya da kurulumu ve migrasyonları yeniden çalıştırmadan mevcut yerel
kaynakları yeniden kontrol eder. Düz başlatmalar ve otomatik başlatma bu politikayı
atlayamaz. Korunan sürümü sürdürürken [koruma başlatma incelemesini](./cli.md#restart-with-preserved-infrastructure)
izleyin; yalnızca bu değişiklikler amaçlandığında ayrı olarak gözden geçirilmiş
mutabakatı (reconciliation) seçin.

## Hazırlık durumu zorunlu servis kurulumunu içerir {#readiness-includes-required-service-setup}

Çalışan bir konteyner, başarılı bir yerel sağlık yoklaması (native health probe)
ve tamamlanmış servis kurulumu birbirinden ayrı gerçeklerdir. Omnitron üçünü de
saklar. `postProvision` içeren bir ön ayar, altyapı hazır hâle gelmeden önce
başarıyla tamamlanmalıdır. PostgreSQL veritabanı oluşturma ile zorunlu uzantılar
ve anonim erişimin devre dışı bırakıldığı MinIO bucket oluşturma işlemleri zorunlu
kurulum kapsamındadır. Kısmi başarı, yığının hazır olduğunu bildirmesine izin vermez;
tanılama başarısız olan bildirimi belirtir.

Kurulum durumunu ve nedenini görmek için `omnitron infra status --stack <project>/<stack>`
veya `omnitron stack status <project> <stack>` komutlarını kullanın. Console da
Containers ve yığın altyapısı bölümlerinde aynı kanıtları gösterir. Docker sağlık
sütunu yerel yoklama sonucu olarak kalır; başarısız bir kurulumun yanında `healthy`
yazabilir. `pending` kurulumun henüz tamamlanmadığı anlamına gelir, `ready` gözlemlenen
konteyner nesli için tamamlanmayı onaylar ve `failed` başarısızlık nedenini içerir.
Mevcut olmayan bir kurulum gözlemi **doğrulanmamış** demektir; eski bir daemon veya
yalnızca yerel listeleme kurulumun başarılı olduğunu kanıtlayamaz. Yerel daemon
kullanılamadığında, kapsam belirtilmemiş `infra status` komutu yalnızca yerel
verileri etiketler.

`--stack` olmadan envanter bu makineyi kapsar. `--stack example/dev` ile denetleyici
genel projeyi ve yığını çözümler, ardından kayıtlı sahiplik etiketlerine göre yerel
konteynerleri seçer. Uzak veya küme bir yığın için yanıt kendi düğümlerinden gelir.
Sıfır servis bildiren bir düğüm, envanterini bildirmeyen bir düğümden ayrı olarak
tanımlanır. Eksik düğüm bazlı kapsam, sıfır olmayan bir çıkış kodu döndürür ve
yanıt veren düğümlerden gelen satırları korur. Denetleyici istenen yığını
çözümleyemezse komut hatayı bildirir.

Başarısız olan kurulum, yerel sağlık durumu izin verdiği sürece sınırlı geri çekilme
(bounded backoff) ile yeniden denenir. Bu işlem aksi hâlde sağlıklı olan bir konteyneri
yeniden başlatmaz. Yeni konteyner kimliği, yeniden başlatma zamanı veya değişen kurulum
bildirimleri önceki onayı geçersiz kılar. Arka uç devri (backend handoff) gözlemleri
korur; yerel yoklama başarısız bir kurulumu silemez. Eski bir arka uç, geri alma
(rollback) sonrasında bu yeni kurulum tanılamalarını zorunlu kılmaz.

Özel ön ayar kancaları idempotent olmalı ve herhangi bir zorunlu adım başarısız
olduğunda hata fırlatmalıdır. PostgreSQL uzantıları seçilen imajda bulunmalıdır.
MinIO kurulum yeniden denemeleri, eski bir yapılandırma tarafından oluşturulmuş bir
bucket için bile `anonymous=none` ayarını geri yükler. Kurulum hataları Titan
tanılamalarını kullanır ve metni sınırlandırmadan önce bilinen servis kimlik
bilgilerini maskeler. Bir altyapı hazırlık sonucu; uygulama şema migrasyonlarını,
harici servisleri veya uçtan uca uygulama sağlığını doğrulamaz; bunlar için ayrı
kontroller vardır.

`node test/runtime/preset-readiness.mjs dist` yerel regresyon kontrolü (derleme
sonrasında `apps/omnitron` dizininden çalıştırılır), önbelleğe alınmış PostgreSQL
ve MinIO ön ayar imajlarını gerektirir. Yalnızca ağı veya yayınlanmış portu olmayan,
CPU/bellek sınırlandırılmış ve bellek destekli verilere sahip özel konteynerler
oluşturur ve ardından tam olarak bu konteynerleri kaldırır.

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

- **Ön ayar kısayolu** — `{ preset: 'postgres', config?: {...} }`. Ön ayar
  kayıt defteri bunu tam bir `IServiceRequirement` nesnesine genişletir.
- **Tam gereksinim** — özel servisler için doğrudan `IServiceRequirement` nesnesi.

### Yerleşik ön ayarlar {#built-in-presets}

| Ön ayar | Tür | Varsayılan portlar | Notlar |
| ------- | --- | ------------------ | ------ |
| `postgres` | veritabanı | `5432` | Yapılandırılabilir uzantılar, veritabanları, sürüm |
| `redis` | önbellek | `6379` | Yapılandırılabilir maxmemory politikası |
| `minio` | depolama | `9000` (API), `9001` (konsol) | Bucket'lar, kota, genel/özel erişim |
| `openresty` | ağ geçidi | `8080` | `configDir` bağlar, anlık yeniden yüklenebilir (hot-reloadable) Lua |
| `tor` | daemon | yapılandırılabilir | Hidden service desteği |

Ön ayarlar sürümlendirilir: omnitron sürümünü yükseltmek ön ayar varsayılanlarını
değiştirebilir, ancak her proje kendi ekosistem yapılandırmasını sabitler.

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

Geriye dönük uyumluluk için hâlâ çalışmaktadır, ancak bundan sonra standart
biçim birleştirilmiş `services: { ... }` eşlemesidir.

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

Çözümleyici bunu ekosistem düzeyindeki bildirimle birleştirir ve uygulama
başına ortam değişkeni (env) enjeksiyonunu üretir.

### Kısayol boolean değerleri {#shorthand-booleans}

| Bildirim | Etki |
| -------- | ---- |
| `"database": true` | Paylaşılan Postgres içinde bu uygulama için otomatik olarak bir veritabanı oluşturur; `DATABASE_URL` enjekte eder |
| `"database": { "dedicated": true }` | Özel (dedicated) bir Postgres konteyneri sağlar |
| `"database": { "dialect": "mysql" }` | Lehçe ipucu (ön ayar mimarisi alternatifleri destekler; bugün yerleşik olarak yalnızca `postgres` sunulmaktadır) |
| `"redis": true` | Otomatik olarak bir Redis DB indeksi atar; `REDIS_URL` enjekte eder |
| `"redis": { "dedicated": true }` | Özel (dedicated) Redis konteyneri |
| `"s3": true` | Paylaşılan MinIO üzerinde varsayılan bucket |
| `"s3": { "bucket": "X", "quota": "10gb" }` | Kotalı adlandırılmış bucket |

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

| Şablon | Şuna çözümlenir |
| ------ | --------------- |
| `${host}` | Sağlayıcı tarafından çözümlenen ana makine adı / IP |
| `${port:<name>}` | Adlandırılmış port için çözümlenen port |
| `${secret:<name>}` | Çalışma zamanında şifresi çözülen gizli değer |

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

`networkMode` tek bir bildirimin ortama göre farklı şekilde sağlanmasına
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
sağlıklı olana kadar uygulamanın başlatılmasını engeller. Kritik olmayan servisler
ise en iyi çaba (best-effort) esasına göre çalışır.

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

- `external: { host, ports }` — sağlamayı devre dışı bırakır, mevcut bir
  sunucuya yönlendirir.
- `docker: { ... }` — Docker yapılandırmasını geçersiz kılar.
- `bareMetal: { ... }` — bare-metal yapılandırmasını geçersiz kılar.
- `disabled: true` — bu yığın için bu servisi tamamen atlar.

Geçersiz kılmalar `<appName>/<serviceName>` anahtarları kullanılarak uygulama
kapsamlı olarak da tanımlanabilir:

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
3. Bildirilen portlar / birimler / ortam değişkenleriyle konteyneri başlatır.
4. Sağlıklı duruma gelene (veya `startupTimeout` dolana) kadar Docker'ın sağlık kontrolünü yoklar.
5. Çözümleyiciye `ContainerState` bildirir.

Konteyner yaşam döngüsü uzlaştırılır — sağlayıcı, bildirilen servislerin
çalışan konteynerlerle eşleştiğini periyodik olarak doğrular. Sapan
konteynerler yeniden başlatılır; sahipsiz kalanlar kaldırılır.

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

Dikkat: `volumes` bir dizi değil **eşleme** (`name → path | spec`) yapısındadır
ve konteyner ortam değişkenleri `env` değil `environment` alanındadır.
`privileged` / `capabilities` alanı yoktur.

### Konteyner kaynak limitleri {#container-resource-limits}

`docker.resources`, aynı ayırıcı üzerinden servis konteynerlerine ve Docker
uygulamalarına uygulanır:

```typescript
resources: {
  memory: '512m',
  memoryReservation: '256m',
  cpus: 0.5,
  shmSize: '64m',
}
```

Bellek boyutları Docker'ın ikili birimlerini kullanır. Pozitif bir RAM limiti veya
rezervasyonu en az 6 MiB olmalıdır; bir rezervasyon sıfır olmayan kesin bir limiti
aşamaz. Rezervasyon kesin bir üst sınır değil, esnek bir hedeftir. Sıfır bellek
veya CPU değeri ilgili limiti kaldırır; takas (swap) alanını yapılandırmaz. CPU
değerleri sonlu, negatif olmayan ve nano CPU cinsinden tam olarak temsil edilebilir
olmalıdır. Sıfır paylaşımlı bellek boyutu Docker'ın varsayılanını seçer. Üst düzey
`docker.shmSize` mevcut olduğunda `docker.resources.shmSize` değerini geçersiz kılar.

Doğrulama; ağlar, birimler veya konteynerler oluşturulmadan önce çalışır. Oluşturma
sonrasında Omnitron, CPU kotası geçersiz kılmaları da dahil olmak üzere gerçek Docker
`HostConfig` yapılandırmasını denetler; tek başına bir istenen belirtim etiketi
limitlerin uygulandığının kanıtı değildir. Aynı gözlem, altyapı uzlaştırma ve
devir (handoff) benimseme süreçlerine de katılır.

**Mevcut dağıtımlar:** önceki sürümler kaynak bildirimlerini Docker'a aktarmadan
saklayabiliyordu. Uzlaştırma artık durum bilgisi tutan (stateful) servisler dahil bu
konteynerleri yeniden oluşturulması gerekenler olarak raporlar. Bakım penceresinden
önce planı, adlandırılmış birimleri, imaj sabitlemelerini ve gerçek limitleri inceleyin.
Bir arka uç devri, uyumsuz altyapıyı sessizce kabul etmek yerine reddetmelidir; yeniden
oluşturma gerektiğinde yeni konteyner kimlikleri beklenir. Mevcut adlandırılmış birimler
yeniden kullanılır, ancak konteynerin değiştirilmesi servisi kesintiye uğratır.

### `IVolumeMount` {#ivolumemount}

```typescript
interface IVolumeMount {
  source:    string;     // host path (bind mount) or named volume
  target:    string;     // path inside the container
  readonly?: boolean;
}
```

Adlandırılmış birimler isteğe bağlı olarak oluşturulur ve konteyner yeniden
başlatmalarında korunur. Bağlama (bind) noktaları, ana makine yollarından doğrudan okuma yapar.

## Yalın donanım (bare-metal) sağlayıcısı {#bare-metal-provider}

`prod` yığınları için (veya Docker istemediğiniz her yerde) yalın donanım
sağlama ipuçları bildirin. Bunlar Omnitron'a servisi hedef ana makinede nasıl
kuracağını / bulacağını / doğrulayacağını söyler:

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

Yönetmediğiniz harici bir ana makine için, `external: { host, ports }` içeren bir
yığın `serviceOverride` tanımını tercih edin (aşağıya bakın) — bu, sağlamayı
devre dışı bırakır ve yalnızca bağlantıyı kurar.

### `IBareMetalServiceConfig` {#ibaremetalserviceconfig}

```typescript
interface IBareMetalServiceConfig {
  apt?:             { latest: string[]; repository?: string };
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

Burada bir servis keşif katmanı yoktur (`consul` / `k8s` sağlayıcısı bulunmaz) —
yalın donanım yapılandırması kurulumu ve disk üzerindeki düzeni tanımlar.
Canlı harici uç noktalar `serviceOverrides.external` üzerinden bağlanır.

### Ana makine paketlerini izleme {#tracking-host-packages}

Ana makine bağımlılıklarını, onları tüketen yalın donanım varyantı altında bildirin. Örneğin, sistem Tor vekil sunucusunu kullanan bir servis, ana makine dağıtımı için kararlı sürümü izleyebilir.

```json
{
  "apt": {
    "latest": ["tor", "tor-geoipdb"],
    "repository": "https://deb.torproject.org/torproject.org"
  }
}
```

İsteğe bağlı HTTPS deposu, `<VERSION_CODENAME>/main` ikili kanalını seçer. Bunu düğüm üzerinde kapsamı belirlenmiş bir `Signed-By` anahtarıyla yapılandırın. Bir depo belirtilmediğinde, ana makinenin APT politikası adayı seçer. `Requires=tor@default.service` gibi bir systemd bağımlılığı servislerin sırasını belirler ve paket sürümü kısıtlaması taşımaz.

`omnitron infra inspect <project>/<stack>` yerel dizinleri okur ve kurulu ile aday sürümleri, paket tutmalarını (hold) ve kaynak uyumsuzluklarını raporlar. Yöneticiler aynı kanıtları Console'da **Stacks → Diagnose → Inspect hosts** altında okuyabilir. Yığın sağlama, sürümleri çözümlemeden önce dizinleri yeniler. Önizleme, yeni geçişli bağımlılıkları listeler. Sağlama, seçimi yeniden denetler ve kaldırmaları, sürüm düşürmeleri, diğer kurulu paketlerdeki değişiklikleri veya değişen bir bağımlılık kümesini reddeder. Paket bakımcısı betikleri servisleri yeniden başlatabilir; bu nedenle canlı bir yükseltmeyi bir bakım penceresi içinde gözden geçirin. Paket denetimleri inceleme ve sağlama sırasında çalışır. Dağıtımlar arasında güncellemelere ihtiyaç duyduğunuzda ana makinede zamanlanmış yama bakımı yapılandırın.

Docker `tor` ön ayarı ayrı bir paket yaşam döngüsüne sahiptir. Alpine 3.24 giriş noktası, konteynerde zaten bir paket kurulu olduğunda bile başlangıçta Tor'u kararlı daldan çözümler. Çalışan süreçler yeniden başlatılana kadar mevcut ikili dosyalarını korur. Sistem vekil sunucusunu ve onion ağ geçidini bağımsız olarak inceleyin.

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

Sağlık durumu, yalnızca konteyner `running` durumundayken geçerli bir Docker yoklamasıdır.
Durdurulmuş, duraklatılmış veya yeniden başlatılan bir konteyner kendi yaşam döngüsü
durumunu ve `health: none` değerini raporlar; Docker'ın önceki çalıştırmadan kaydettiği
yoklama sonucu geçerli bir hüküm olarak yeniden kullanılmaz. Çıkış hataları, OOM
sonlandırmaları ve nedenleri `error` alanında kalmaya devam eder. Aynı okuma CLI,
Console ve topolojiyi besler.

## Uzlaştırma döngüsü {#reconcile-loop}

Arka plan servisi (daemon) içinde periyodik bir uzlaştırıcı çalışır:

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

Uzlaştırıcı her 30 saniyede bir ve ayrıca isteğe bağlı olarak (`omnitron infra up` /
`infra down`) çalışır.

### Değişen bildirimlerin uygulanması {#applying-changed-declarations}

Bir projenin yapılandırması yeniden okunduktan sonra, durdurulmuş veya başarısız olmuş
yığınının başlatılması geçerli altyapı bildirimini yeniden çözümler. Yerel yönetici ve
alıcı düğüm bu planı aynı sağlama yolu üzerinden uygular. Mevcut bir gözlemci yeniden
kullanılır; ilk bildirimi kalıcı bir önbellek değildir. Zaten çalışmakta olan bir yığını
başlatmak eşgüçlü (idempotent) kalır ve yapılandırma değişikliklerini dağıtmaz.

Değişen bir imaj, ortam değişkeni, bağlama noktası, komut veya yerel sağlık denetimi
normal belirtim uzlaştırmasından geçer. Yalnızca etkilenen konteynerler yeniden oluşturulur;
değişmeyen servisler yerel kimliklerini korur. Adlandırılmış birimler yerinde kalır.
Veritabanı veya paket (bucket) kurulumunun değiştirilmesi, konteyner belirtimi değişmese bile
önceki hazırlık sonucunu geçersiz kılar ve zorunlu kurulumun yeniden başarılı olması gerekir.
Konteyner değişimi etkilenen servisi kesintiye uğratabilir: değişen bir bildirimi uygulamadan
önce bu kesintiyi planlayın ve veri/şema uyumluluğunu doğrulayın.

Önceki tanım değiştirilmeden önce adayın tamamı çözümlenir. Önceki sağlık taramaları,
yerel uzlaştırma ve uç nokta temizliği ilk olarak boşaltılır. Eşzamanlı sağlama, durdurma,
sahiplik yenileme veya arka uç devri, aynı yığın için çakışan bir işlemi sessizce
onaylayamaz. Başarısız bir yeniden deneme, tanılama ve yeniden deneme için gözlemciyi ve
kabul edilen istenen durumu korur. Geçersiz çözümleme önceki tanımı bozulmadan bırakır.

Bir bildirimin kaldırılması gözlemcisini serbest bırakır; o konteyneri veya verilerini
**silmez**. Açık kaldırma işlemi, yığına ait kaynaklar için hâlâ olağan gözden
geçirilmiş durdurma yolunu gerektirir. Yalnızca izlemeye yönelik sahiplik yenilemesi de
ayrı kalır: korunan bir konteynerin belirtimini değiştiremez.

Yerel yeniden yapılandırmayı, eşgüçlü yeniden denemeyi ve korunan bir birim işaretçisiyle
(sentinel) gözden geçirilmiş durdurma/başlatmayı sınamak için derleme sonrasında
`apps/omnitron` içinden `node test/runtime/stack-infrastructure-reconfiguration.mjs dist receipt.json`
komutunu çalıştırın. Test düzeneği önbelleğe alınmış `alpine:3.24` imajından iki yalıtılmış
konteyner kullanır, hiçbir port yayımlamaz ve doğrulama sonrasında yalnızca kendi
konteynerlerini ve geçici birimini kaldırır.

### Durdurduğunuz bir konteyner geri gelir {#a-container-you-stopped-comes-back}

Operatörlerin ilk karşılaştığı dal budur ve başka bir şeyle karıştırılması kolaydır.
**Bildirilen ancak çalışmayan bir servis, bir döngü adımı içinde yeniden başlatılır** —
siz durdurduktan en fazla 30 saniye sonra `docker stop` geri alınmış gibi görünür.
Arka plan servisi `Service not running — auto-restarting` günlüğünü yazar.

Altyapıya karşı bir kesintiyi yeniden üretmeyi denemeden önce şunu bilmekte fayda var:
`docker stop sample-dev-redis` servisi kapalı tutmak yerine yalnızca bir sonraki
uzlaştırma adımına kadar sürer. Konteynerin kendi `RestartCount` değeri `0` olarak
kalırken — bunu Docker yapmamıştır — `StartedAt` değeri ilerler; bunu bir Docker
yeniden başlatma politikasından bu şekilde ayırt edersiniz. Bir servisi kapalı tutmak
için onu `omnitron infra down` üzerinden durdurun (bu, uzlaştırıcının düzelttiği bir
sapma değil, bildirilen bir niyettir) veya arka plan servisinin yönetmediği tek
kullanımlık bir konteyner çalıştırın.

### Denemeyi ne zaman bırakır {#when-it-stops-trying}

Başarısız bir yeniden başlatma üstel geri çekilmeye (backoff) girer: 30 saniye ile başlar
ve 15 dakikalık bir tavan değere kadar ikiye katlanır. Çalışan ancak **sağlıksız (unhealthy)**
bir konteynerin kurtarılması aynı gecikmeyi kullanır ve yeni konteyneri henüz sağlıklı
duruma gelmemiş başarılı bir oluşturma dahil her yeniden oluşturma girişimini sayar.
`starting`, bilinmeyen sağlık durumu ve başarılı bir oluşturma çağrısı kurtarma olarak
kabul edilmez. Başarısız olmuş zorunlu bir kurulumu bulunmayan ve `healthy` olarak
gözlemlenen (veya yerel yoklama bildirmeyen) çalışan bir konteyner gecikmeyi temizler.
Geri çekilme, arka plan servisinin tanılama günlüğünde görünür kalır.

Sağlıksız durumdan kurtarma aşağıdakilerin tümünü gerektirir:

- Aynı tam konteyner kimliği ve `StartedAt` için tamamlanmış, başarısız olmuş farklı
  Docker yoklamaları; önbelleğe alınmış tek bir sonucun yeniden okunması başka bir
  başarısızlık olarak sayılmaz.
- O sağlıksız örneğin ilk geçerli gözleminden bu yana en az 60 saniye geçmiş olması ve
  süre sonunda veya sonrasında yeni bir başarısızlık gerçekleşmesi.
- 60 saniyeden daha eski olmayan, gelecek tarihli veya geçerli konteyner başlangıcından
  önceki bir tarihe ait olmayan bir son yoklama. Eksik veya geçersiz yerel kanıt,
  konteyneri yerinde bırakır ve kurtarmanın neden beklediğini günlüğe yazar.
- Süresi dolmuş bir yeniden deneme gecikmesi ve kaldırmadan hemen önce yapılan taze bir
  yerel inceleme. Kurtarılan, yeniden başlatılan veya değiştirilen bir konteyner bu
  kararı iptal eder.

Docker'ın kendi `restarting` durumu kendi yerel yeniden başlatma politikasına bırakılır.
Otomatik sağlık kurtarma ve olağan sağlama, konteyner başına aynı değişiklik kilidini
kullanır ve izleme sahipliği devredilmeden önce her ikisi de boşaltılır. Yalnızca eşleşen
Omnitron ayırma etiketlerine sahip tam yerel kimlik kaldırılabilir. Yoklama komutu
çıktısı `healthCheck` alanından hariç tutulur; üstveri yalnızca tamamlanma zamanını ve
çıkış kodunu içerir, böylece komut çıktısı bu tanılama alanı üzerinden sızamaz.

Arka uç devri, yerel başarısızlık kanıtlarını ve yeniden deneme gecikmelerini korur.
Daha eski bir anlık görüntünün içe aktarılması yeni bir onay penceresi başlatır: geçmiş
yoklama sayıları farklı başarısızlıkları kanıtlayamaz. Daha eski bir arka uca geri dönüş,
o sürümün kurtarma politikasını geri yükler; daha yeni güvenlik garantilerini korumaz.

Docker'ın gerçek yoklama zaman damgalarını ve geçen ek süreyi doğrulamak için derleme
sonrasında `apps/omnitron` içinden `node test/runtime/native-health-recovery.mjs dist`
komutunu çalıştırın. 0,25 CPU, 32 MiB bellek ile ağ, port veya birim olmadan tek bir
tek kullanımlık konteynerde önbelleğe alınmış `alpine:3.24` imajını kullanır. En az
60 saniye boyunca gerçek başarısızlığı ve kurtarmayı gözlemler, ardından yalnızca kendi
konteynerini kaldırır.

## Hayalet uç nokta temizleyicisi {#phantom-endpoint-janitor}

Çöken veya kaldırılan uygulamalar, durum deposunda bayat ortam değişkeni enjeksiyonları
bırakır. Hayalet temizleyici bunları süpürür:

- Yalnızca kaldırılmış uygulamalar tarafından başvurulan uç noktalar → hayalet olarak işaretlenir.
- Saklama penceresinden daha eski hayalet uç noktalar durum deposundan düşürülür.
- Altta yatan Docker konteynerleri açıkça istenmedikçe kaldırılmaz (operatör verileri
  saklamak isteyebilir).

## Altyapıda gizli bilgiler {#secrets-in-infrastructure}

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

`:` öncesindeki dize şablonlarda kullanılan mantıksal addır; `{ secret: 'X' }`, arka plan
servisinin şifrelenmiş gizli bilgi deposundaki (`omnitron secret set X ...`) bir anahtara
başvurur. Gizli bilgiler **enjeksiyon zamanında** çözümlenir — asla diske yazılmaz.

## Servis başına sağlık denetimleri {#health-checks-per-service}

Sağlık denetimi, iç içe yoklama blokları kümesi değil, ayrıştırılmış tek bir
`{ type, target }` çiftidir:

```typescript
interface IServiceHealthCheck {
  type:    'http' | 'tcp' | 'command' | 'jsonrpc';
  target:  string;        // http: URL path · tcp: port name · command: shell cmd · jsonrpc: method
  interval?:    string;   // default '30s'
  timeout?:     string;   // default '10s'
  retries?:     number;   // default 5
  startPeriod?: string;   // grace before first check; default '30s'
  jsonrpc?: { port: string; method: string; path?: string; auth?: {...} };
}
```

```json
{ "healthCheck": { "type": "command", "target": "pg_isready -U postgres", "interval": "5s", "retries": 10 } }
{ "healthCheck": { "type": "tcp",  "target": "tcp" } }
{ "healthCheck": { "type": "http", "target": "/healthz", "timeout": "10s" } }
```

Dört yoklama türü — `http`, `tcp`, `command` ve `jsonrpc` (sonuncusu blokzincir arka plan
servisleri içindir). Altyapı kapısı, bağımlı uygulamalar için başlatma kapısını ne zaman
açacağına karar vermek üzere bunları kullanır.

## API ağ geçidi entegrasyonu {#api-gateway-integration}

`gateway` yapılandırıldığında (ön ayar veya özel), Omnitron `configDir` dizininizden ve otomatik oluşturulan upstream eşlemelerinden bir OpenResty yapılandırması oluşturur. Bunu `gateway-generator.ts` gerçekleştirir.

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

Bu, uygulama sürecinizin port değiştirebilmesine rağmen operatör tarafından yazılmış nginx yapılandırmasının değişmemesi anlamına gelir — oluşturulan upstream eşlemesi her zaman güncel konumu işaret eder.

## CLI yüzeyi {#cli-surface}

| Komut | Etki |
| ----- | ---- |
| `omnitron infra up` | Tüm altyapıyı sağlar |
| `omnitron infra down` | Sahip olunan bağımsız konteynerleri gözlemlenen Docker kimliklerine göre durdurur ve kaldırır. Birimleri korunur. Eski `--volumes` bayrağı hata döndürür. |
| `omnitron infra status [--stack <project>/<stack>]` (`ps`) | Yerel ana bilgisayar envanteri veya seçilen yığının gözlemlenen konteynerleri ve kurulumu |
| `omnitron infra logs [service] [-f] [-n N]` | Konteyner günlüklerini canlı izler |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Yerel yığının PostgreSQL kabuğunu açar veya tek seferlik SQL çalıştırır. Komut istemcinin çıkış durumunu döndürür. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Yerel yığının Redis kabuğunu açar veya seçilen veritabanında bir Redis komutu yürütür. |
| `omnitron infra migrate [app] [--dry-run]` | Çalışma alanı paket taşıma betiklerini bağımlılık sırasına göre çözümler ve çalıştırır. Paketleri incelemek için `--dry-run` kullanın. |
| `omnitron infra reset --yes` | Sahip olunan bağımsız konteynerleri yeniden oluşturur ve mevcut birimlerini yeniden kullanır. |

Bir ana bilgisayarda birden fazla yığın aynı hizmete sahip olduğunda, sahip olan yığını açıkça seçin. CLI, proje ve yığın etiketlerini eşleştirir ve incelenen konteyneri kimliğine göre açar. Kapsam dahilindeki bir uygulama veritabanının eksik olması komutu hatayla sonlandırır. Uzak bir yığın için düğümünde bir terminal açın ve komutu orada çalıştırın.

```bash
omnitron infra psql payments --stack sample/dev -c 'SELECT current_database()'
omnitron infra redis-cli --stack sample/dev --db 3 XLEN orders
```

→ Tam başvuru: [CLI / Altyapı](./cli.md#infrastructure).

## Hata modları {#failure-modes}

| Belirti | Neden | Çözüm |
| ------- | ----- | ----- |
| Uygulama "waiting for infrastructure" durumunda takılı kaldı | Kritik hizmet sağlıksız veya zaman aşımına uğruyor | Kontrol etmek için `omnitron infra status`; `startupTimeout` değerini artırın |
| `omnitron infra up` port çakışması bildiriyor | İki yığın aynı port için yarışıyor | Yığın ayarlarında `portOffsets` kullanın |
| Uzlaştırıcı bir konteyneri sürekli yeniden oluşturuyor | İmaj değişti ancak önbellek bayat | `docker pull` veya `omnitron infra reset` |
| Uygulamada hayalet ortam değişkenleri | Eski hizmet bildirimi temizlenmemiş | Hayalet temizleyici bunu otomatik olarak yönetir; saklama penceresinden sonra yeniden çalıştırın |
| Sağlık kontrolü geçiyor ancak uygulama bağlanamıyor | Ağ güvenlik duvarı / Docker ağı uyumsuzluğu | Konteynerin doğru ağda olduğunu doğrulayın; `omnitron infra logs <service>` çıktısını kontrol edin |

## Kaçınılması gereken kalıplar {#anti-patterns}

- **Uygulama kodunda `DATABASE_URL` değerini sabit kodlamak.** Alt sistemin
  tüm amacı bunu enjekte etmektir. `process.env.DATABASE_URL` üzerinden okuyun.
- **Temel hizmetlerde `critical: true` ayarını atlamak.** Bu ayar olmadan
  uygulama, veritabanı hazır olmadan başlar ve sert bir şekilde
  çöker. Varsayılan değer `true` şeklindedir; olduğu gibi bırakın.
- **Bir `redis` örneğini DB ofsetleri olmadan geliştirme ve hazırlık (staging)
  ortamları arasında paylaşmak.** Anahtar alanları çakışır. `portOffsets` ve
  `redisDbOffset` kullanın.
- **Bir veritabanını temizlemek için konteyner sıfırlamayı kullanmak.** Sıfırlama işlemi adlandırılmış birimleri korur. İçeriğini değiştirmek için veritabanının kendi gözden geçirilmiş bakım prosedürünü kullanın.
- **Gizli bilgileri ortam şablonlarına değişmez değerler olarak gömmek.**
  `${secret:X}` şablonunu kullanın; arka plan servisi enjeksiyon zamanında şifreyi çözer.
- **Çözümleyiciyi atlayarak elle Docker compose yazmak.**
  `omnitron.config.ts` dosyasından sapmalar uzlaştırıcıda sürekli çakışmaya yol açar.

## Sağlama öncesi hazırlık durumu {#readiness-before-provisioning}

Bir ortamı başlatmadan önce `omnitron stack diagnose <project> <stack>` komutunu veya **Stacks → Diagnose** seçeneğini
kullanın. Bu bir gözlem işlemidir, uygulama kancalarının deneme amaçlı (dry-run)
yürütülmesi değildir. Port rezerve etmeden veya yeni bir sahip kaydetmeden,
sağlama işlemiyle aynı çözümleyiciyi kullanarak yerel altyapı planını çözümler.

Otomatik olarak çıkarılan veritabanı ve bucket gereksinimleri, açık port
veya kimlik bilgisi geçersiz kılmalarına rağmen korunur. Aynı konteyner için çakışan bildirimler,
ilk uygulamanın belirtimini sessizce seçmek yerine planı
reddeder. Geçersiz bir hizmet ön ayarı, farklı bir eski plana geri dönmek yerine
çözümlemeyi başarısız kılar. Kapsam için [Console hazırlık raporları](./console.md#stacks) ve
otomasyon için [CLI çıkış kodları](./cli.md#stack-management) belgelerine bakın.

## Ayrıca bakınız {#see-also}

- [Yapılandırma](./configuration.md) — `infrastructure: { ... }` bölümünün bulunduğu yer
- [CLI](./cli.md#infrastructure) — `omnitron infra ...`
- [Hizmetler başvurusu](./services-reference.md) — `OmnitronInfra` yöntemleri
- [Mimari](./architecture.md#infrastructure-subsystem) — bunun konumlandığı yer
