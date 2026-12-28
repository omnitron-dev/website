---
sidebar_position: 8
id: "tr/omnitron/infrastructure"
slug: "/tr/docs/omnitron/infrastructure"
title: "Altyapı"
description: "Postgres / Redis / S3 / özel konteynerlerin bildirimsel olarak sağlanması."
locale: "tr"
canonicalId: "omnitron/infrastructure"
canonicalSha256: "e480dc93dd20f4b7"
---

# Altyapı {#infrastructure}

Omnitron, altyapıyı **uygulamalarınızın bildirimsel bağımlılıkları** olarak ele alır. Bir uygulama neye ihtiyacı olduğunu (bir Postgres veritabanı, bir Redis örneği, özel bir blokzincir daemon'ı veya başka herhangi bir şey) bildirir. Sahip olan yığın (stack) eksik servisleri sağlar, bağlantı parametrelerini çözümler ve uygulama başlangıcında bunları enjekte eder. Bir düğüm tahsisi (node allocation) veya harici olarak yönetilen yığın, bu servislerin başka bir kopyasını sağlamadan açık bağlantı ayarlarını kullanır.

Yerleşimleri ve bağlamaları incelemek için [topoloji çalışma alanını](./topology.md) kullanın. Düğümler arası onarım, kaynak duyarlı yerleşim ve veri kurtarma işlemleri [kontrol düzlemi tasarımını](./resilient-control-plane.md) izler; tek başına bir konteyner sağlamak bu garantileri uygulamaz.

`apps/omnitron/src/infrastructure/` dizini referans alınarak doğrulanmıştır:

:::filetree{title="infrastructure/"}
- `infrastructure.service.ts` — orkestratör servisi
- `service-resolver.ts` — her yığın için doğru sağlayıcıyı seçer
- `container-runtime.ts` — Docker sağlayıcısı
- `stack-infra-manager.ts` — yığın başına yaşam döngüsü
- `server-registry.ts` — bare-metal bağlantı kayıt defteri
- `config-normalizer.ts` — şema doğrulama
- `host-ingress.service.ts` — paylaşılan ana makine giriş (ingress) yaşam döngüsü
- `host-ingress-config.ts` — ana makine ağ geçidi yapılandırması
- `infrastructure-gate.ts` — hazırlık bariyeri (bağımlılıklar sağlıklı olana kadar uygulama başlangıcını engeller)
- `phantom-endpoint-janitor.ts` — ölü çözümlemeleri temizler
- `presets/` — yerleşik ön ayarlar (postgres, redis, minio, openresty, tor)
- `runtime/` — sağlayıcı çalışma zamanı sözleşmeleri
- `types.ts` — genel türler
:::

## İki bildirim katmanı {#two-layers-of-declaration}

| Katman | Ne bildirirsiniz | Nerede |
| ------ | ---------------- | ------ |
| **Ekosistem** | Tüm proje için hangi servislerin mevcut olduğu | `omnitron.config.ts` → `infrastructure: { ... }` |
| **Uygulama** | Bu belirli uygulamanın neye ihtiyacı olduğu | `config/default.json` → `omnitron: { ... }` |

Ekosistem katmanı "5432 portunda şu veritabanlarıyla Postgres çalıştırıyoruz" der; uygulama katmanı ise "şu ortam değişkenleriyle `main` veritabanına erişime ihtiyacım var" der. Çözümleyici (resolver) ikisini birbirine bağlar.

## Altyapı sahipliği {#infrastructure-ownership}

Bağımlılık keşfi, bir uygulamanın neye ihtiyacı olduğunu yanıtlar. Her düğüme o bağımlılığı sağlama veya geçişlerini (migrations) çalıştırma izni vermez. Bir yığının `infrastructureOwnership` alanı bu sorumluluğu bildirir:

| Mod | Sorumluluk |
| --- | ---------- |
| `stack` (varsayılan) | Yığın, keşfedilen gereksinimleri altyapı bildirimleriyle birleştirir, servisleri sağlar ve geçişlerinin sahibi olur |
| `controller` | Oluşturulan yerel bir düğüm tahsisi, uygulamaları denetleyici tarafından sağlanan bağlantı ayarlarını kullanarak başlatır; `managedOrigin` alanı kaynak projeyi/yığını tanımlar |
| `external` | Yığın, uygulamaları açıkça yapılandırılmış mevcut servislere karşı başlatır; sağlama ve geçişlerin sahibi harici bir operatördür |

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

Denetleyici, kaynak yığının altyapısından sorumlu olmaya devam eder. Düğüm tahsisini yeniden başlatmak, uygulama gereksinimlerini yeni `sample/deployed` konteynerleri olarak yeniden yorumlamamalı, varsayılan veritabanı/Redis uç noktalarını ikame etmemeli veya geçişleri yeniden çalıştırmamalıdır. Oluşturulan tahsis, çözümlenmiş uygulama yapılandırmasını ve açık kaynak bağlamasını korur. Bu durum Omnitron'un sağlama ve geçiş aşamalarını yönetir; uygulamanın kendi başlangıç kancaları (startup hooks) yine uygulamanın kendi yapılandırmasını izler ve aynı sahiplik politikasına uymalıdır.

Sahip olmayan (non-owning) modlar yalnızca yerel uygulama tahsisleri için geçerlidir; denetleyicinin uzak/küme yığını için geçerli değildir. Yığın düzeyindeki altyapı bildirimlerini ve `serviceOverrides` tanımlarını reddederler ve diğer yığınlara ait ekosistem varsayılanlarını yok sayarlar; uygulama bağlantılarını açıkça sağlayın. Sahip olan bir yığın, yalnızca bazı bağımlılıklar harici olduğunda servis başına harici geçersiz kılmaları (external overrides) yine de kullanabilir. Sahiplik tanılaması bu durumları kullanılamayan bir Docker daemon'ından ayırt eder. Uç nokta erişilebilirliği, kimlik bilgileri ve şema uygun kontrollerle doğrulanana kadar harici hazırlık durumu **bilinmiyor** olarak kalır; sağlamanın atlanması bir veritabanının hazır olduğunun kanıtı değildir.

Bir yığın sahip olmayan duruma geçtiğinde, bir sahiplik yenilemesi eski süreç içi izleyicileri (in-process monitors) serbest bırakabilir. Konteynerleri durdurmaz veya kaldırmaz, birimleri (volumes) değiştirmez ya da geçişleri çalıştırmaz. `managedOrigin` alanına sahip ancak açık bir sahiplik modu bulunmayan eski bir tahsis, geçiş yapılana kadar güvenli kapalı (fail-closed) durumda başarısız olur. Bağlanmamış eski bir oluşturulan yapılandırma adından tanımlanamaz; denetlenmiş bir kaynak bağlamasına ve uyumlu bir çalışma zamanına ihtiyaç duyar. Yeni oluşturucu, çalışmakta olan düğümleri geriye dönük olarak düzeltmez.

`--keep-infrastructure` ile yapılan bir bakım durdurması da kalıcı bir koruma politikasını muhafaza eder. Gözden geçirilmiş koruma başlatması (preservation start), mevcut yerel kaynakları yeni sağlama yapmadan veya kurulum ve geçişleri yeniden çalıştırmadan tekrar kontrol eder. Düz başlatmalar ve otomatik başlatma bu politikayı atlayamaz. Korunan sürümü devam ettirirken [koruma başlatması incelemesini](./cli.md#restart-with-preserved-infrastructure) izleyin; ayrı olarak gözden geçirilmiş uzlaştırmayı yalnızca bu değişiklikler amaçlandığında seçin.

## Hazırlık durumu zorunlu servis kurulumunu içerir {#readiness-includes-required-service-setup}

Çalışan bir konteyner, başarılı bir yerel sağlık yoklaması (native health probe) ve tamamlanmış servis kurulumu birbirinden ayrı olgulardır. Omnitron üçünü de saklar. `postProvision` içeren bir ön ayar, altyapı hazır hale gelmeden önce başarıyla tamamlanmalıdır. PostgreSQL veritabanı oluşturma ve gerekli eklentiler ile anonim erişimi devre dışı bırakılmış MinIO kovası (bucket) oluşturma zorunlu kurulum adımlarıdır. Kısmi başarı yığının hazır bildirmesine izin vermez; tanılama çıktısı başarısız olan bildirimi belirtir.

Kurulum durumunu ve nedenini görmek için `omnitron infra status --stack <project>/<stack>` veya `omnitron stack status <project> <stack>` komutunu kullanın. Console, Konteynerler ve yığın altyapısı görünümlerinde aynı kanıtları gösterir. Docker sağlık sütunu yerel yoklama sonucu olarak kalır; başarısız bir kurulumun yanında `healthy` yazabilir. `pending` kurulumun henüz tamamlanmadığı anlamına gelir, `ready` gözlemlenen konteyner nesli için tamamlanmayı doğrular ve `failed` nedenini içerir. Eksik bir kurulum gözlemi **doğrulanmamış** demektir; eski bir daemon veya yalnızca yerel (native-only) listeleme kurulumun başarılı olduğunu kanıtlayamaz. Yerel daemon kullanılamadığında, kapsam belirtilmemiş `infra status` çıktısı yalnızca yerel verileri etiketler.

`--stack` olmadan envanter bu makineyi kapsar. `--stack example/dev` ile denetleyici genel projeyi ve yığını çözümler, ardından yerel konteynerleri kayıtlı sahiplik etiketlerine göre seçer. Uzak veya küme yığını için yanıt düğümlerden gelir. Sıfır servis bildiren bir düğüm, envanterini hiç bildirmeyen bir düğümden ayrı olarak tanımlanır. Eksik düğüm kapsamı sıfır olmayan bir çıkış kodu döndürür ve yanıt veren düğümlerin satırlarını korur. Denetleyici istenen yığını çözümleyemezse komut hatayı bildirir.

Başarısız kurulum, yerel sağlık durumu izin verdiği sürece sınırlı geri çekilme (bounded backoff) ile yeniden denenir. Bu işlem aksi halde sağlıklı olan bir konteyneri yeniden başlatmaz. Yeni konteyner kimliği, yeniden başlatma zamanı veya değişen kurulum bildirimleri önceki onayı geçersiz kılar. Arka uç devri (backend handoff) gözlemleri korur; yerel yoklama başarısız bir kurulumu silemez. Eski bir arka uç, geri alma (rollback) sonrasında bu yeni kurulum tanılamalarını zorunlu kılmaz.

Özel ön ayar kancaları (preset hooks) idempotent olmalı ve zorunlu herhangi bir adım başarısız olduğunda hata fırlatmalıdır. PostgreSQL eklentileri seçilen imajda mevcut olmalıdır. MinIO kurulum yeniden denemeleri, eski bir yapılandırma tarafından oluşturulmuş bir kova için bile `anonymous=none` ayarını geri yükler. Kurulum hataları Titan tanılamasını kullanır ve metni sınırlamadan önce bilinen servis kimlik bilgilerini maskeler (redact). Bir altyapı hazırlık sonucu; uygulama şema geçişlerini, harici servisleri veya uçtan uca uygulama sağlığını onaylamaz; bunların ayrı kontrolleri vardır.

Yerel regresyon kontrolü `node test/runtime/preset-readiness.mjs dist` (derleme sonrası `apps/omnitron` içinden çalıştırılır) önbelleğe alınmış PostgreSQL ve MinIO ön ayar imajlarını gerektirir. Yalnızca ağı veya yayınlanmış portu olmayan, sınırlı CPU/bellek ve bellek destekli veriye sahip özel konteynerler oluşturur ve ardından tam olarak bu konteynerleri kaldırır.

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

- **Ön ayar kısayolu** — `{ preset: 'postgres', config?: {...} }`. Ön ayar kayıt defteri bunu tam bir `IServiceRequirement` nesnesine genişletir.
- **Tam gereksinim** — özel servisler için doğrudan `IServiceRequirement` nesnesi.

### Yerleşik ön ayarlar {#built-in-presets}

| Ön ayar | Tür | Varsayılan portlar | Notlar |
| ------- | --- | ------------------ | ------ |
| `postgres` | veritabanı | `5432` | Yapılandırılabilir eklentiler, veritabanları, sürüm |
| `redis` | önbellek | `6379` | Yapılandırılabilir maxmemory politikası |
| `minio` | depolama | `9000` (API), `9001` (konsol) | Kovalar, kota, genel/özel erişim |
| `openresty` | ağ geçidi | `8080` | `configDir` bağlar, çalışırken yeniden yüklenebilir Lua |
| `tor` | daemon | yapılandırılabilir | Gizli servis desteği |

Ön ayarlar sürümlendirilir: omnitron sürümünü yükseltmek ön ayar varsayılanlarını değiştirebilir, ancak her proje kendi ekosistem yapılandırmasını sabitler.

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

Geriye dönük uyumluluk için hâlâ çalışır, ancak bundan böyle kanonik biçim birleştirilmiş `services: { ... }` eşlemesidir.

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

Çözümleyici bunu ekosistem düzeyindeki bildirimle birleştirir ve uygulama başına ortam değişkeni enjeksiyonunu üretir.

### Kısayol mantıksal değerleri {#shorthand-booleans}

| Bildirim | Etki |
| -------- | ---- |
| `"database": true` | Paylaşılan Postgres içinde bu uygulama için otomatik olarak bir veritabanı oluşturur; `DATABASE_URL` enjekte eder |
| `"database": { "dialect": "mysql" }` | Diyalekt ipucu (ön ayar mimarisi alternatifleri destekler; bugün yalnızca `postgres` yerleşik olarak sunulur) |
| `"redis": true` | Paylaşılan Redis konteynerinde otomatik olarak bir Redis DB indeksi atar; `REDIS_URL` enjekte eder |
| `"s3": true` | Paylaşılan MinIO üzerinde varsayılan kova (`image` / `docker.image` ile sabitlenmedikçe birlikte gelen MinIO Dockerfile'dan derlenir) |
| `"s3": { "bucket": "X", "quota": "10gb" }` | Kotalı adlandırılmış kova |

`database.dedicated` ve `redis.dedicated` gelecekteki uyumluluk için TypeScript arayüzünde mevcuttur ancak çözümleyici tarafından **okunmaz** — bir yığındaki her uygulama tek bir PostgreSQL konteynerini (ayrı veritabanları) ve tek bir Redis konteynerini (ayrı DB indeksleri) paylaşır. Bir uygulama yalıtılmış bir sunucu gerektirdiğinde ayrı bir yığın veya açık bir `serviceOverrides.external` ana makinesi kullanın.

### Özel altyapı {#custom-infrastructure}

Ön ayarların ötesinde altyapıya ihtiyaç duyan uygulamalar için `infrastructure: { <name>: {...} }` altında tam bir `IServiceRequirement` bildirin.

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

Uygulama başlangıçta doğrudan `SEARCH_URL=http://localhost:9200` ve `SEARCH_API_KEY=<decrypted value>` değerlerini alır.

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

`networkMode` değerini yığın düzeyinde veya ortam değişkeni aracılığıyla ayarlayın; çözümleyici eşleşen varyantı seçer.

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

**Altyapı kapısı** (`infrastructure-gate.ts`), `critical: true` olarak işaretlenen her servis sağlıklı olana kadar uygulamanın başlatılmasını engeller. Kritik olmayan servisler en iyi çaba (best-effort) esasıyla çalıştırılır.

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

- `external: { host, ports }` — sağlamayı devre dışı bırakır, mevcut bir sunucuya işaret eder.
- `docker: { ... }` — Docker yapılandırmasını geçersiz kılar.
- `bareMetal: { ... }` — bare-metal yapılandırmasını geçersiz kılar.
- `disabled: true` — bu yığın için bu servisi tamamen atlar.

Geçersiz kılmalar `<appName>/<serviceName>` anahtarları kullanılarak uygulama kapsamına da alınabilir:

```typescript
serviceOverrides: {
  // Only the analytics app's search uses a custom image:
  'analytics/search': { docker: { image: 'opensearch:2.x' } },
}
```

## Docker sağlayıcısı {#docker-provider}

`dev` / `test` yığınları için varsayılan sağlayıcı Docker'dır. Sağlayıcı:

1. İmajı çeker (yerelde yoksa).
2. Konteyner ağı eksikse oluşturur.
3. Konteyneri tanımlı portlar / birimler / ortam değişkenleriyle başlatır.
4. Sağlıklı duruma gelene (veya `startupTimeout` dolana) kadar Docker sağlık kontrolünü yoklar.
5. Çözümleyiciye `ContainerState` durumunu bildirir.

Konteyner yaşam döngüsü uzlaştırılır — sağlayıcı, tanımlı servislerin çalışan konteynerlerle eşleştiğini periyodik olarak doğrular. Sapma gösteren konteynerler yeniden başlatılır; sahipsiz kalanlar kaldırılır.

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

`volumes` alanının bir dizi değil, bir **eşlem** (`name → path | spec`) olduğuna ve konteyner ortam değişkenlerinin `env` değil `environment` altında tanımlandığına dikkat edin. `privileged` / `capabilities` alanı bulunmamaktadır.

### Konteyner kaynak sınırları {#container-resource-limits}

`docker.resources`, aynı ayırıcı üzerinden hem servis konteynerlerine hem de Docker uygulamalarına uygulanır:

```typescript
resources: {
  memory: '512m',
  memoryReservation: '256m',
  cpus: 0.5,
  shmSize: '64m',
}
```

Bellek boyutları Docker'ın ikili birimlerini kullanır. Pozitif bir RAM sınırı veya rezervasyonu en az 6 MiB olmalıdır; bir rezervasyon, sıfır olmayan bir katı sınırı aşamaz. Rezervasyon katı bir üst sınır değil, esnek bir hedeftir. Sıfır bellek veya CPU değeri söz konusu sınırı kaldırır; takas (swap) yapılandırmaz. CPU değerleri sonlu, negatif olmayan ve nano CPU cinsinden tam olarak temsil edilebilir olmalıdır. Sıfır paylaşımlı bellek boyutu Docker'ın varsayılanını seçer. Üst düzey `docker.shmSize` mevcut olduğunda `docker.resources.shmSize` değerini geçersiz kılar.

Doğrulama; ağlar, birimler veya konteynerler oluşturulmadan önce çalışır. Oluşturma sonrasında Omnitron, CPU kotası geçersiz kılmaları dahil gerçek Docker `HostConfig` yapılandırmasını denetler; tek başına bir hedeflenen belirtim etiketi, sınırların uygulandığının kanıtı değildir. Aynı gözlem, altyapı uzlaştırmasına ve devir kabulüne de katılır.

**Mevcut dağıtımlar:** Önceki sürümler, kaynak bildirimlerini Docker'a aktarmadan tutabiliyordu. Uzlaştırma artık durumlu servisler dahil bu konteynerleri yeniden oluşturma gerektirenler olarak raporlar. Bir bakım penceresi öncesinde planı, adlandırılmış birimleri, imaj sabitlemelerini ve gerçek sınırları inceleyin. Bir arka uç devri, uyumsuz altyapıyı sessizce kabul etmek yerine reddetmelidir; yeniden oluşturma gerektiğinde konteyner kimliklerinin değişmesi beklenir. Mevcut adlandırılmış birimler yeniden kullanılır, ancak konteyner değişimi servisi kesintiye uğratır.

### `IVolumeMount` {#ivolumemount}

```typescript
interface IVolumeMount {
  source:    string;     // host path (bind mount) or named volume
  target:    string;     // path inside the container
  readonly?: boolean;
}
```

Adlandırılmış birimler ihtiyaç duyulduğunda oluşturulur ve konteyner yeniden başlatmalarında korunur. Bağlama montajları (bind mounts) ise ana makine yollarını birebir okur.

## Bare-metal sağlayıcısı {#bare-metal-provider}

`prod` yığınları için (veya Docker istemediğiniz herhangi bir yerde) bare-metal sağlama ipuçları tanımlayın. Bunlar Omnitron'a servisi hedef ana makinede nasıl kuracağını / bulacağını / doğrulayacağını söyler:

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

Yönetmediğiniz bir harici ana makine için `external: { host, ports }` içeren bir yığın `serviceOverride` tanımını tercih edin (aşağıya bakın) — bu, sağlamayı devre dışı bırakır ve yalnızca bağlantıyı bağlar.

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

Burada bir servis keşif katmanı yoktur (`consul` / `k8s` sağlayıcısı bulunmaz) — bare-metal yapılandırması kurulum + disk düzenini tanımlar. Canlı harici uç noktalar `serviceOverrides.external` üzerinden bağlanır.

### Ana makine paketlerini izleme {#tracking-host-packages}

Ana makine bağımlılıklarını, onları tüketen bare-metal varyantı altında tanımlayın. Örneğin, sistemdeki bir Tor vekil sunucusunu kullanan bir servis, ana makine dağıtımı için kararlı sürümü izleyebilir.

```json
{
  "apt": {
    "latest": ["tor", "tor-geoipdb"],
    "repository": "https://deb.torproject.org/torproject.org"
  }
}
```

İsteğe bağlı HTTPS deposu, kendi `<VERSION_CODENAME>/main` ikili kanalını seçer. Bunu düğüm üzerinde kapsamı belirlenmiş bir `Signed-By` anahtarıyla yapılandırın. Bir depo belirtilmediğinde, adayı ana makinenin APT politikası seçer. `Requires=tor@default.service` gibi bir systemd bağımlılığı servislerin sırasını belirler ve herhangi bir paket sürümü kısıtı taşımaz.

`omnitron infra inspect <project>/<stack>` yerel dizinleri okur ve kurulu ile aday sürümleri, paket tutmalarını ve kaynak uyuşmazlıklarını raporlar. Yöneticiler aynı kanıtları Console içinde **Stacks → Diagnose → Inspect hosts** altında okuyabilir. Yığın sağlaması, sürümleri çözümlemeden önce yetkisiz, özel bir `0700` APT durum dizininde paket listelerini yeniler. Önizleme, yeni geçişli bağımlılıkların tamamını listeler. Sağlama seçimi tekrar kontrol eder; kaldırmaları, sürüm düşürmeleri, diğer kurulu paketlerdeki değişiklikleri veya değişen bir bağımlılık kümesini reddeder. Paket bakımcısı betikleri servisleri yeniden başlatabilir; bu nedenle canlı bir yükseltmeyi bir bakım penceresinde inceleyin. Paket kontrolleri inceleme ve sağlama sırasında çalışır. Dağıtımlar arasında güncellemelere ihtiyaç duyduğunuzda ana makinede zamanlanmış yama bakımı yapılandırın.

Dağıtım paketleri yerine doğrulanmış arşivler olarak sunulan bare-metal servisler için `binaryRelease` tanımlayın (`name`, `version`, `executables` ve `url`, `sha256` ile isteğe bağlı `directory` içeren mimari bazlı `archives[arch]`). Sağlama, ana makinenin Python 3.9+ doğrulayıcısını kullanarak arşiv özetini doğrular ve çalıştırılabilir dosyaları `/opt/omnitron/binaries/<name>/<version>` altına çıkarır.

Docker `tor` ön ayarı ayrı bir paket yaşam döngüsüne sahiptir. Alpine 3.24 giriş noktası, konteynerde halihazırda kurulu bir paket bulunduğunda bile başlangıçta Tor'u kararlı daldan çözümler. Çalışan süreçler yeniden başlatılana kadar mevcut ikili dosyalarını korur. Sistem vekil sunucusunu ve onion ağ geçidini bağımsız olarak inceleyin.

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

Sağlık durumu yalnızca konteyner `running` durumundayken güncel bir Docker yoklamasıdır. Durdurulmuş, duraklatılmış veya yeniden başlatılmakta olan bir konteyner kendi yaşam döngüsü durumunu ve `health: none` bilgisini raporlar; Docker'ın önceki çalışmasından kaydedilen yoklama sonucu güncel bir karar olarak yeniden kullanılmaz. Çıkış hataları, OOM sonlandırmaları ve nedenleri `error` alanında kalmaya devam eder. Aynı okuma CLI, Console ve topolojiyi besler.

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

Uzlaştırıcı her 30 saniyede bir ve ek olarak isteğe bağlı (`omnitron infra up` / `infra down`) çalışır.

### Değişen bildirimleri uygulama {#applying-changed-declarations}

Bir projenin yapılandırması yeniden okunduktan sonra, durdurulmuş veya başarısız olmuş yığınını başlatmak mevcut altyapı bildirimini yeniden çözümler. Yerel yönetici ve alıcı düğüm bu planı aynı sağlama yolu üzerinden uygular. Mevcut bir gözlemci yeniden kullanılır; ilk bildirimi kalıcı bir önbellek değildir. Halihazırda çalışan bir yığını başlatmak eşgüçlü (idempotent) kalır ve yapılandırma değişikliklerini dağıtmaz.

Değişen bir imaj, ortam değişkeni, bağlama, komut veya yerel sağlık kontrolü normal belirtim uzlaştırmasından geçer. Yalnızca etkilenen konteynerler yeniden oluşturulur; değişmeyen servisler yerel kimliklerini korur. Adlandırılmış birimler yerinde kalır. Veritabanı veya kova (bucket) kurulumunun değiştirilmesi, konteyner belirtimi değişmese bile önceki hazırlık sonucunu geçersiz kılar ve gerekli kurulumun yeniden başarılı olması gerekir. Konteyner değişimi etkilenen servisi kesintiye uğratabilir: değişen bir bildirimi uygulamadan önce bu kesintiyi planlayın ve veri/şema uyumluluğunu doğrulayın.

Önceki tanım değiştirilmeden önce adayın tamamı çözümlenir. Önceki sağlık taramaları, yerel uzlaştırma ve uç nokta temizliği önce boşaltılır. Eşzamanlı sağlama, durdurma, sahiplik yenileme veya arka uç devri aynı yığın için çakışan bir işlemi sessizce onaylayamaz. Başarısız bir yeniden deneme, tanılama ve yeniden deneme için gözlemciyi ve kabul edilen hedeflenen durumu korur. Geçersiz çözümleme önceki tanımı bozulmadan bırakır.

Bir bildirimin kaldırılması gözlemcisini serbest bırakır; ancak o konteyneri veya verilerini **silmez**. Açık kaldırma işlemi yine de yığının sahip olduğu kaynaklar için olağan incelenmiş durdurma yolunu gerektirir. Yalnızca izlemeye yönelik sahiplik yenilemesi de ayrı kalır: tutulan bir konteynerin belirtimini değiştiremez.

Derlemeden sonra yerel yeniden yapılandırmayı, eşgüçlü yeniden denemeyi ve korunan bir birim işaretçisiyle incelenmiş durdurma/başlatmayı sınamak için `apps/omnitron` dizininden `node test/runtime/stack-infrastructure-reconfiguration.mjs dist receipt.json` komutunu çalıştırın. Test düzeneği önbelleğe alınmış `alpine:3.24` imajından iki yalıtılmış konteyner kullanır, hiçbir port yayımlamaz ve doğrulamadan sonra yalnızca kendi konteynerlerini ve geçici birimini kaldırır.

### Durdurduğunuz bir konteyner geri gelir {#a-container-you-stopped-comes-back}

Operatörlerin ilk karşılaştığı davranış budur ve bunu başka bir şeyle karıştırmak kolaydır. **Çalışmayan tanımlı bir servis bir döngü adımı içinde yeniden başlatılır** — siz durdurduktan en fazla 30 saniye sonra `docker stop` geri alınmış gibi görünür. Daemon `Service not running — auto-restarting` günlüğünü yazar.

Altyapıya karşı bir kesintiyi yeniden üretmeye çalışmadan önce şunu bilmekte fayda vardır: `docker stop sample-dev-redis`, servisi kapalı tutmak yerine yalnızca bir sonraki uzlaştırma adımına kadar sürer. Konteynerin kendi `RestartCount` değeri `0` olarak kalır — bunu Docker yapmamıştır — ancak `StartedAt` değeri ilerler; bunu bir Docker yeniden başlatma politikasından ayırt etmenin yolu budur. Bir servisi kapalı tutmak için onu `omnitron infra down` aracılığıyla durdurun (bu, uzlaştırıcının düzelttiği bir sapma değil, beyan edilmiş bir niyettir) veya daemon'un yönetmediği tek kullanımlık bir konteyner çalıştırın.

### Denemeyi ne zaman bırakır {#when-it-stops-trying}

Başarısız bir yeniden başlatma üstel geri çekilmeye (exponential backoff) girer: 30 saniyeden başlar ve ikiye katlanarak en fazla 15 dakika tavanına ulaşır. Çalışan **sağlıksız** bir konteynerin kurtarılması da aynı gecikmeyi kullanır ve yeni konteyneri sağlıklı hale gelmemiş başarılı bir oluşturma da dahil olmak üzere her yeniden oluşturma girişimini sayar. `starting`, bilinmeyen sağlık durumu ve başarılı bir oluşturma çağrısı kurtarmayı sağlamış sayılmaz. Başarısız olmuş zorunlu bir kurulumu bulunmayan ve `healthy` olarak gözlemlenen (veya yerel yoklama tanımlamayan) çalışan bir konteyner gecikmeyi temizler. Geri çekilme daemon'un tanılama günlüğünde görünür kalır.

Sağlıksız kurtarma aşağıdakilerin tümünü gerektirir:

- Aynı tam konteyner kimliği ve `StartedAt` için tamamlanmış, başarısız farklı Docker yoklamaları; önbelleğe alınmış tek bir sonucu yeniden okumak başka bir başarısızlık olarak sayılmaz.
- Söz konusu sağlıksız örneğin ilk geçerli gözleminden bu yana en az 60 saniye geçmiş olması ve bu sürenin sonunda veya sonrasında yeni bir başarısızlığın görülmesi.
- 60 saniyeden daha eski olmayan, gelecek bir tarihe veya mevcut konteyner başlangıcından öncesine tarihlenmemiş bir son yoklama. Eksik veya geçersiz yerel kanıt, konteyneri olduğu yerde bırakır ve kurtarmanın neden beklediğini günlüğe yazar.
- Süresi dolmuş bir yeniden deneme gecikmesi ve kaldırmadan hemen önce taze bir yerel inceleme. Kurtarılmış, yeniden başlatılmış veya değiştirilmiş bir konteyner bu kararı iptal eder.

Docker'ın kendi `restarting` durumu kendi yerel yeniden başlatma politikasına bırakılır. Otomatik sağlık kurtarma ve olağan sağlama aynı konteyner bazlı mutasyon kilidini kullanır ve izleme sahipliği devredilmeden önce her ikisi de boşaltılır. Yalnızca eşleşen Omnitron ayırma etiketlerine sahip tam yerel kimlik kaldırılabilir. Yoklama komutu çıktısı `healthCheck` alanının dışında tutulur; üst veri yalnızca tamamlanma zamanını ve çıkış kodunu içerir, böylece komut çıktısı bu tanılama alanından sızamaz.

Arka uç devri yerel başarısızlık kanıtlarını ve yeniden deneme gecikmelerini korur. Daha eski bir anlık görüntüyü içe aktarmak yeni bir onay penceresi başlatır: geçmiş yoklama sayıları farklı başarısızlıkları kanıtlayamaz. Daha eski bir arka uca geri dönüş o sürümün kurtarma politikasını geri yükler; daha yeni güvenlik garantilerini korumaz.

Docker'ın gerçek yoklama zaman damgalarını ve geçen ek süreyi doğrulamak için derlemeden sonra `apps/omnitron` dizininden `node test/runtime/native-health-recovery.mjs dist` komutunu çalıştırın. Bu komut; ağ, port veya birim olmadan, 0.25 CPU ve 32 MiB bellek ile tek bir tek kullanımlık konteynerde önbelleğe alınmış `alpine:3.24` imajını kullanır. En az 60 saniye boyunca gerçek başarısızlığı ve kurtarmayı gözlemler, ardından yalnızca kendi konteynerini kaldırır.

## Hayalet uç nokta temizleyicisi {#phantom-endpoint-janitor}

Çöken veya kaldırılan uygulamalar durum deposunda bayat ortam değişkeni enjeksiyonları bırakır. Hayalet temizleyici bunları süpürür:

- Yalnızca kaldırılmış uygulamalar tarafından başvurulan uç noktalar → hayalet olarak işaretlenir.
- Saklama penceresinden daha eski hayalet uç noktalar durum deposundan silinir.
- Altta yatan Docker konteynerleri açıkça istenmedikçe kaldırılmaz (operatör verileri saklamak isteyebilir).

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

`:` işaretinden önceki dize şablonlarda kullanılan mantıksal addır; `{ secret: 'X' }` ise daemon'un şifreli gizli veri deposundaki (`omnitron secret set X ...`) bir anahtara başvurur. Gizli veriler **enjeksiyon sırasında** çözümlenir — asla diske yazılmaz.

## Servis başına sağlık kontrolleri {#health-checks-per-service}

Sağlık kontrolü, iç içe geçmiş bir yoklama blokları kümesi değil,
tek bir ayrıştırılmış `{ type, target }` çiftidir:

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

Dört yoklama türü vardır: `http`, `tcp`, `command` ve `jsonrpc` (sonuncusu
blokzincir daemon'ları içindir). Altyapı geçidi, bağımlı uygulamalar için
başlatma kapısını ne zaman açacağına karar vermek üzere bunları kullanır.

## API ağ geçidi entegrasyonu {#api-gateway-integration}

`gateway` yapılandırıldığında (ön ayarlı veya özel), Omnitron `configDir`
dizininizden ve otomatik üretilen upstream eşlemelerinden bir OpenResty
yapılandırması oluşturur. Bu işlemi `gateway-generator.ts` gerçekleştirir.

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

Bu, uygulama sürecinizin port değiştirebilmesi ve operatör tarafından yazılan
nginx yapılandırmasının değişmemesi anlamına gelir — üretilen upstream eşlemesi
her zaman geçerli konumu gösterir. Yerel Unix alan soketlerine yönlendirme
yaparken `GATEWAY_UPSTREAM_TRANSPORT=unix` değerini ayarlayın; Omnitron koşullu
konak TCP güvenlik duvarı kurallarını yalnızca TCP upstream'leri gerektirdiğinde açar.

## Konak sahipli genel ingress {#host-owned-public-ingress}

Çok kiracılı üretim Linux konakları için `OmnitronInfra`, uygulama yığınlarından
ve daemon yeniden başlatmalarından bağımsız tek bir genel OpenResty konteynerine
sahiptir. Özel `omnitron.host-ingress.*` etiketleri taşır ve yığın sonlandırmaları
ile sıradan `infra down` komutlarının onu asla seçmemesi için `omnitron.managed`,
proje ve yığın etiketlerini kasıtlı olarak dışarıda bırakır. Durum ve özel
değiştirilemez sertifika anlık görüntüleri `~/.omnitron/host-ingress` dizininde
tutulur (kısıtlayıcı izinlerle yedekleyin); yayınlama işlemi, `@sha256:...` özetiyle
sabitlenmiş bir imaja karşı `--pull never`, bir Linux `flock` kilidi ve sınırlandırılmış
konteyner limitleri (`1` worker, `1` CPU, `256 MiB` RAM, `64` PID, `64 MiB` tmpfs) kullanır.

Konağı bir kez yapılandırın (ayarlar yapılandırmadan sonra değiştirilemez;
kontrol dinleyicisi yalnızca `127.0.0.1` adresine bağlanır):

```bash
omnitron --json infra ingress configure host.json
```

`host.json`; `image` (`openresty/openresty@sha256:...`), `httpPort`,
`httpsPort`, `controlPort`, `certificateRoot` ve `proxyPolicy`
(`{ "mode": "cloudflare-only", "trustedCidrs": [...], "allowLoopbackProbes": false }`
veya `{ "mode": "direct", "trustedCidrs": [] }`) alanlarını belirtir. Bilinmeyen
HTTP konakları ve bilinmeyen TLS SNI istekleri reddedilir.

Uygulamalar rotaları, tam `(project, stack, app)` sahip demetiyle anahtarlanan
compare-and-swap nesilleri aracılığıyla yayınlar (`expectedGeneration: null` yalnızca
ilk yayınlamada kullanılır; upstream'ler yalnızca düz `127.0.0.1` veya `::1` adresleriyle
sınırlandırılmıştır; `maxBodyBytes` varsayılan olarak `16 MiB` olup `1–128 MiB` aralığındadır):

| Komut | Etki |
| ------- | ------ |
| `omnitron --json infra ingress status` | Salt okunur durum: `generation`, `observedGeneration`, `applications`, `ownerRevisions`, `recoveryPending` |
| `omnitron --json infra ingress check <manifest>` | Salt okunur kabul kontrolü (sahiplik, ayrılmış portlar, şema, sertifika SAN/anahtar eşleşmesi; `nativeConfigValidated: false` raporlar) |
| `omnitron --json infra ingress validate <manifest>` | `current` bağlantısını değiştirmeden değişmez hazırlama (staging) + gerçek `nginx -t` doğrulaması (`nativeConfigValidated: true`, `ownerRevision` döndürür) |
| `omnitron --json infra ingress apply <manifest>` | Atomik sembolik bağ yayınlama + loopback nesil onayı (`preparedOwnerRevision` ve ilk eski `takeover` destekler) |
| `omnitron --json infra ingress remove <manifest>` | Diğer kiracıları koruyarak tek bir `(project, stack, app)` sahibini kaldırır |
| `omnitron --json infra ingress restore <manifest>` | Diğer kiracıları etkilemeden, `expectedGeneration` + `expectedOwnerRevision` koruması altında bir sahibi `fromGeneration` nesline geri alır |
| `omnitron --json infra ingress rollback-takeover <manifest>` | İkinci bir kiracı katılmadan önce ilk sıra-1 eski kaynak devrini geri alır |
| `omnitron --json infra ingress recover` | Bir çökmeden sonra kesintiye uğramış bir yayınlama veya devralma günlüğünü tamamlar ya da geri alır |

Dağıtım sırasında diğer kiracıları rahatsız etmeden bir kiracıyı bakıma almak için,
alan adlarını, TLS ayarlarını ve `reservedPorts` değerlerini koruyup konumlarını
`[{ "path": "/", "deny": 503 }]` ile değiştirin (`503`, `Retry-After: 60`,
`Cache-Control: no-store` yanıtı döner). Uygulama sahipli host-network kaynağından
ilk geçiş için, ilk `validate`/`apply` çağrısında bir `takeover` tanımlayıcısı
(`containerId`, `containerName`, `expectedLabels` ve sabitlenmiş yaprak DER `certificateSha256` yoklaması)
sağlayın; `stack start --infrastructure preserve --dry-run` doğrulanmış önceki örneği
`retainedIngress` altında izler. Bkz.
[HOST-INGRESS.md](https://github.com/omnitron-dev/omni/blob/v0.4.42/apps/omnitron/HOST-INGRESS.md).

## Korunan altyapı bağlamaları {#retained-infrastructure-bindings}

Bir yığını eski konak sahipli altyapıdan (`postgres`, `minio`, `nominatim`)
taşırken, `OmnitronRetainedBindings` (`omnitron retained-bindings`) yerel Unix
soketi üzerinden iki taraflı Ed25519 + X25519 ECDH-ES/A256GCM mühürlemesi kullanan
açık bir emanetçi (custodian) protokolü olarak çalışır:

| Komut | Etki |
| ------- | ------ |
| `omnitron retained-bindings identity` | İki taraflı mühürleme için emanetçi açık anahtar kimliğini yazdırır |
| `omnitron retained-bindings approve <ticket> --expect <sha> --declaration <file> [--comparison <file>] [--options <file>]` | İncelenmiş bir eski bağlama biletini tam bildirim özetiyle karşılaştırarak onaylar |
| `omnitron retained-bindings apply <id> --expect <sha> (--source-approval <file> \| --capsule <file>) --out <new-file>` | Onaylanmış bir bağlama kapsülünü mühürler veya yeni bir çıktı dosyasına uygular |
| `omnitron retained-bindings revoke <id> --expect <sha>` | Daha önce onaylanmış bir bağlama biletini iptal eder |

## CLI yüzeyi {#cli-surface}

| Komut | Etki |
| ------- | ------ |
| `omnitron infra up` | Tüm altyapıyı sağlar |
| `omnitron infra down` | Sahipli bağımsız konteynerleri gözlemlenen Docker ID'lerine göre durdurur ve kaldırır. Birimleri (volumes) korunur. Eski `--volumes` bayrağı hata döndürür. |
| `omnitron infra status [--stack <project>/<stack>]` (`ps`) | Yerel konak envanteri veya seçilen yığının gözlemlenen konteynerleri ve kurulumu |
| `omnitron infra logs [service] [-f] [-n N]` | Konteyner günlüklerini takip eder |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Yerel yığının PostgreSQL kabuğunu açar veya SQL komutunu bir kez çalıştırır. Komut, istemcinin çıkış durumunu döndürür. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Yerel yığının Redis kabuğunu açar veya seçilen veritabanında bir Redis komutu çalıştırır. |
| `omnitron infra migrate [app] [--dry-run]` | Çalışma alanı paketi geçiş (migration) betiklerini bağımlılık sırasına göre çözümler ve çalıştırır. Paketleri incelemek için `--dry-run` kullanın. |
| `omnitron infra reset --yes` | Sahipli bağımsız konteynerleri yeniden oluşturur ve mevcut birimlerini yeniden kullanır. |

Tek bir konakta birden fazla yığın aynı servise sahip olduğunda, sahip yığını açıkça seçin. CLI, proje ve yığın etiketlerini eşleştirir ve incelenen konteyneri ID ile açar. Eksik bir kapsamlı uygulama veritabanı, komutu hata ile sonlandırır. Uzak bir yığın için, ilgili düğümde bir terminal açın ve komutu orada çalıştırın.

```bash
omnitron infra psql payments --stack sample/dev -c 'SELECT current_database()'
omnitron infra redis-cli --stack sample/dev --db 3 XLEN orders
```

→ Tam referans: [CLI / Altyapı](./cli.md#infrastructure).

## Hata modları {#failure-modes}

| Belirti | Neden | Çözüm |
| ------- | ----- | --- |
| Uygulama "waiting for infrastructure" durumunda takılı kalıyor | Kritik servis sağlıksız veya zaman aşımına uğruyor | Kontrol için `omnitron infra status`; `startupTimeout` değerini artırın |
| `omnitron infra up` port çakışması bildiriyor | İki yığın aynı port için yarışıyor | Yığın ayarlarında `portOffsets` kullanın |
| Mutabakatçı (reconciler) bir konteyneri sürekli yeniden oluşturuyor | İmaj değişmiş ancak önbellek bayat | `docker pull` veya `omnitron infra reset` çalıştırın |
| Uygulamada hayalet ortam değişkenleri (phantom env vars) | Eski servis bildirimi temizlenmemiş | Hayalet temizleyici (phantom janitor) otomatik olarak ilgilenir; saklama penceresinden sonra yeniden çalıştırın |
| Sağlık kontrolü geçiyor ancak uygulama bağlanamıyor | Ağ güvenlik duvarı / Docker ağı uyumsuzluğu | Konteynerin doğru ağda olduğunu doğrulayın; `omnitron infra logs <service>` çıktısını kontrol edin |

## Anti-desenler {#anti-patterns}

- **Uygulama koduna `DATABASE_URL` değerini sabit kodlamak.** Alt sistemin
  tüm amacı bunu enjekte etmektir. `process.env.DATABASE_URL` üzerinden okuyun.
- **Temel servislerde `critical: true` ayarını atlamak.** Bu olmadan,
  uygulama veritabanı hazır olmadan başlar ve sert bir şekilde çöker.
  Varsayılan değer `true` şeklindedir; olduğu gibi bırakın.
- **DB ofsetleri olmadan dev ve staging arasında bir `redis` örneğini paylaşmak.**
  Anahtar uzayları (keyspaces) çakışır. `portOffsets` ve `redisDbOffset` kullanın.
- **Bir veritabanını temizlemek için konteyner sıfırlama kullanmak.** Sıfırlama, adlandırılmış birimleri (named volumes) korur. İçeriğini değiştirmek için veritabanının kendi gözden geçirilmiş bakım prosedürünü kullanın.
- **Gizli bilgileri env şablonlarına sabit değer olarak gömmek.**
  `${secret:X}` şablonunu kullanın; daemon enjeksiyon zamanında şifreyi çözer.
- **Çözümleyiciyi atlayıp elle Docker compose yazmak.**
  `omnitron.config.ts` dosyasından sapmalar mutabakatçı çalkalanmasına (reconciler thrashing) yol açar.

## Sağlama öncesi hazırlık kontrolü {#readiness-before-provisioning}

Bir ortamı başlatmadan önce `omnitron stack diagnose <project> <stack>` komutunu veya
**Stacks → Diagnose** seçeneğini kullanın. Bu bir gözlemdir; uygulama kancalarının
deneme (dry-run) çalıştırması değildir. Port rezerve etmeden veya yeni bir sahip kaydetmeden,
sağlama ile aynı çözümleyiciyi kullanarak yerel altyapı planını çözümler.

Otomatik olarak çıkarılan veritabanı ve kova (bucket) gereksinimleri, açık port veya
kimlik bilgisi geçersiz kılmalarında da korunur. Aynı konteyner için çakışan
bildirimler, ilk uygulamanın belirtimini sessizce seçmek yerine planı reddeder.
Geçersiz bir servis ön ayarı, farklı bir eski plana geri düşmek yerine çözümlemeyi
başarısız kılar. Kapsam için [Console hazırlık raporları](./console.md#stacks) ve
otomasyon için [CLI çıkış kodları](./cli.md#stack-management) bölümlerine bakın.

## Ayrıca bakınız {#see-also}

- [Yapılandırma](./configuration.md) — `infrastructure: { ... }` yapılandırmasının bulunduğu yer
- [CLI](./cli.md#infrastructure) — `omnitron infra ...`
- [Servisler referansı](./services-reference.md) — `OmnitronInfra` yöntemleri
- [Mimari](./architecture.md#infrastructure-subsystem) — bunun mimarideki yeri
