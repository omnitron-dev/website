---
sidebar_position: 8
id: "tr/omnitron/infrastructure"
slug: "/tr/docs/omnitron/infrastructure"
title: "Altyapı"
description: "Postgres / Redis / S3 / özel konteynerlerin bildirimsel olarak sağlanması."
locale: "tr"
canonicalId: "omnitron/infrastructure"
canonicalSha256: "541cad14af49de83"
---

# Altyapı {#infrastructure}

Omnitron altyapıyı **uygulamalarınızın bildirimsel bağımlılıkları** olarak ele alır. Bir uygulama neye ihtiyacı olduğunu bildirir (bir Postgres veritabanı, bir Redis örneği, özel bir blokzincir arka plan servisi, herhangi bir şey). Sahip olan stack eksik servisleri sağlar, bağlantı parametrelerini çözer ve bunları uygulama başlangıcında enjekte eder. Bir düğüm tahsisi (node allocation) veya harici olarak yönetilen bir stack ise bu servislerin başka bir kopyasını sağlamadan açık bağlantı ayarlarını kullanır.

Yerleşimleri ve bağlamaları incelemek için [topoloji çalışma alanını](./topology.md) kullanın. Düğümler arası onarım, kaynak duyarlı yerleşim ve veri kurtarma [kontrol düzlemi tasarımını](./resilient-control-plane.md) izler; yalnızca bir konteyner sağlamak bu garantileri tek başına uygulamaz.

Şu kaynağa göre doğrulanmıştır: `apps/omnitron/src/infrastructure/`:

:::filetree{title="infrastructure/"}
- `infrastructure.service.ts` — orkestratör servisi
- `service-resolver.ts` — her stack için doğru sağlayıcıyı seçer
- `container-runtime.ts` — Docker sağlayıcısı
- `stack-infra-manager.ts` — stack bazlı yaşam döngüsü
- `server-registry.ts` — bare-metal bağlantı kayıt defteri
- `config-normalizer.ts` — şema doğrulama
- `host-ingress.service.ts` — paylaşılan ana makine giriş (host ingress) yaşam döngüsü
- `host-ingress-config.ts` — ana makine ağ geçidi (host gateway) yapılandırması
- `infrastructure-gate.ts` — hazırlık bariyeri (bağımlılıklar sağlıklı olana kadar uygulama başlatmayı engeller)
- `phantom-endpoint-janitor.ts` — geçersiz (dead) çözümlemeleri temizler
- `presets/` — yerleşik ön ayarlar (postgres, redis, minio, openresty, tor)
- `runtime/` — sağlayıcı çalışma zamanı sözleşmeleri
- `types.ts` — genel türler
:::

## İki bildirim katmanı {#two-layers-of-declaration}

| Katman | Ne bildirirsiniz | Nerede |
| ------ | ---------------- | ------ |
| **Ekosistem** | Projenin tamamı için hangi servislerin bulunduğu | `omnitron.config.ts` → `infrastructure: { ... }` |
| **Uygulama** | Bu belirli uygulamanın neye ihtiyaç duyduğu | `config/default.json` → `omnitron: { ... }` |

Ekosistem katmanı "şu veritabanlarıyla 5432 portunda Postgres çalıştırıyoruz" der; uygulama katmanı ise "şu ortam değişkenleriyle `main` veritabanına erişime ihtiyacım var" der. Çözümleyici (resolver) ikisini birbirine bağlar.

## Altyapı sahipliği {#infrastructure-ownership}

Bağımlılık keşfi, bir uygulamanın neye ihtiyaç duyduğunu yanıtlar. Her düğüme o bağımlılığı sağlama veya migrasyonlarını çalıştırma izni vermez. Bir stack'in `infrastructureOwnership` alanı bu sorumluluğu bildirir:

| Mod | Sorumluluk |
| --- | ---------- |
| `stack` (varsayılan) | Stack, keşfedilen gereksinimleri altyapı bildirimleriyle birleştirir, servisleri sağlar ve migrasyonlarının sahipliğini üstlenir |
| `controller` | Oluşturulan yerel bir düğüm tahsisi, uygulamaları kontrolcü tarafından sağlanan bağlantı ayarlarını kullanarak başlatır; `managedOrigin` alanı kaynak projeyi/stack'i tanımlar |
| `external` | Stack, uygulamaları açıkça yapılandırılmış mevcut servislere karşı başlatır; harici bir operatör sağlama ve migrasyonların sahipliğini üstlenir |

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

Kaynak stack'in altyapısından kontrolcü sorumlu olmaya devam eder. Düğüm tahsisini yeniden başlatmak, uygulama gereksinimlerini yeni `sample/deployed` konteynerleri olarak yeniden yorumlamamalı, varsayılan veritabanı/Redis uç noktalarını değiştirmemeli veya migrasyonları yeniden çalıştırmamalıdır. Oluşturulan tahsis, çözümlenmiş uygulama yapılandırmasını ve açık kaynak bağlamasını korur. Bu durum Omnitron'un sağlama ve migrasyon aşamalarını yönetir; uygulama sahipliğindeki başlangıç kancaları (startup hooks) yine uygulamanın kendi yapılandırmasını izler ve aynı sahiplik politikasına uymalıdır.

Sahip olmayan (non-owning) modlar yalnızca yerel uygulama tahsisleri için geçerlidir; kontrolcünün uzak/küme (remote/cluster) stack'i için geçerli değildir. Stack düzeyindeki altyapı bildirimlerini ve `serviceOverrides` tanımlarını reddederler ve başka stack'lere ait ekosistem varsayılanlarını yok sayarlar; uygulama bağlantılarını açıkça sağlayın. Sahip olan (owning) bir stack, yalnızca bazı bağımlılıklar harici olduğunda servis bazlı harici geçersiz kılmaları (external overrides) yine de kullanabilir. Sahiplik tanılamaları (diagnostics), bu durumları kullanılamayan bir Docker daemon'ından ayırt eder. Uç nokta erişilebilirliği, kimlik bilgileri ve şema uygun kontrollerle doğrulanana kadar harici hazırlık durumu **unknown** (bilinmiyor) olarak kalır; sağlamayı atlamak bir veritabanının hazır olduğunun kanıtı değildir.

Bir sahiplik yenilemesi, bir stack sahip olmayan duruma geçtiğinde güncelliğini yitirmiş süreç içi (in-process) izleyicileri serbest bırakabilir. Konteynerleri durdurmaz veya kaldırmaz, birimleri (volumes) değiştirmez ya da migrasyonları çalıştırmaz. `managedOrigin` içeren ancak açık bir sahiplik modu bulunmayan eski bir tahsis, migrasyonu yapılana kadar güvenli şekilde başarısız olur (fail closed). Bağlanmamış daha eski bir oluşturulmuş yapılandırma adından tanınamaz; denetlenmiş bir kaynak bağlaması ve uyumlu bir çalışma zamanı gerektirir. Yeni oluşturucu (generator) çalışan düğümleri geriye dönük olarak düzeltmez.

`--keep-infrastructure` ile yapılan bir bakım durdurması da kalıcı bir koruma politikasını muhafaza eder. İncelenen koruma başlatması (preservation start), mevcut yerel kaynakları yeniden sağlamadan veya kurulum ve migrasyonları tekrar çalıştırmadan yeniden kontrol eder. Düz başlatmalar ve otomatik başlatma bu politikayı atlayamaz. Tutulan sürümü devam ettirirken [koruma başlatması incelemesini](./cli.md#restart-with-preserved-infrastructure) izleyin; ayrı olarak incelenen uzlaştırmayı (reconciliation) yalnızca bu değişiklikler amaçlandığında seçin.

## Hazırlık durumu zorunlu servis kurulumunu kapsar {#readiness-includes-required-service-setup}

Çalışan bir konteyner, başarılı bir yerel sağlık yoklaması (native health probe) ve tamamlanmış bir servis kurulumu birbirinden ayrı gerçeklerdir. Omnitron üçünü de saklar. `postProvision` içeren bir ön ayarın (preset), altyapı hazır hale gelmeden önce başarıyla tamamlanması gerekir. PostgreSQL veritabanı oluşturma ile gerekli eklentiler ve anonim erişimi devre dışı bırakılmış MinIO bucket oluşturma zorunlu kurulumlardır. Kısmi başarı, stack'in hazır (ready) bildirmesine izin vermez; tanılama başarısız olan bildirimi tanımlar.

Kurulum durumunu ve nedenini görmek için `omnitron infra status --stack <project>/<stack>` veya `omnitron stack status <project> <stack>` komutunu kullanın. Console da aynı kanıtları Konteynerler (Containers) ve stack altyapısı bölümlerinde gösterir. Docker sağlık sütunu yerel yoklama sonucu olarak kalır; başarısız bir kurulumun yanında `healthy` yazabilir. `pending` kurulumun tamamlanmadığını belirtir, `ready` gözlemlenen konteyner nesli için tamamlanmayı onaylar ve `failed` nedenini içerir. Eksik bir kurulum gözlemi **doğrulanmamıştır**; daha eski bir daemon veya yalnızca yerel (native-only) bir listeleme kurulumun başarılı olduğunu kanıtlayamaz. Yerel daemon kullanılamadığında, kapsamı belirtilmemiş `infra status` yalnızca yerel verileri etiketler.

`--stack` olmadan envanter bu makineyi kapsar. `--stack example/dev` ile kontrolcü genel (public) projeyi ve stack'i çözümler, ardından kayıtlı sahiplik etiketlerine göre yerel konteynerleri seçer. Uzak veya küme (cluster) bir stack için yanıt düğümlerinden gelir. Sıfır servis bildiren bir düğüm, envanterini hiç bildirmeyen bir düğümden ayrı olarak tanımlanır. Düğüm bazlı eksik kapsam sıfır olmayan bir çıkış kodu (exit code) döndürür ve yanıt veren düğümlerin satırlarını korur. Kontrolcü istenen stack'i çözümleyemezse komut başarısızlığı bildirir.

Başarısız kurulum, yerel sağlık durumu izin verdiği sürece sınırlı geri çekilme (bounded backoff) ile yeniden denenir. Bu işlem aksi halde sağlıklı olan bir konteyneri yeniden başlatmaz. Yeni konteyner kimliği, yeniden başlatma zamanı veya değişen kurulum bildirimleri önceki onayı geçersiz kılar. Backend devri (handoff) gözlemleri korur; yerel yoklama (native polling) başarısız bir kurulumu silemez. Geri alma (rollback) sonrasında daha eski bir backend bu yeni kurulum tanılamalarını zorunlu kılmaz.

Özel ön ayar kancaları (preset hooks) eşgüçlü (idempotent) olmalı ve herhangi bir zorunlu adım başarısızlığında hata fırlatmalıdır. PostgreSQL eklentileri seçilen imajda mevcut olmalıdır. MinIO kurulum yeniden denemeleri, daha eski bir yapılandırma tarafından oluşturulmuş bir bucket için bile `anonymous=none` ayarını geri yükler. Kurulum hataları Titan tanılamalarını kullanır ve metni sınırlamadan önce bilinen servis kimlik bilgilerini sansürler. Bir altyapı hazırlık sonucu; uygulama şema migrasyonlarını, harici servisleri veya uçtan uca uygulama sağlığını doğrulamaz; bunların ayrı kontrolleri vardır.

Yerel regresyon kontrolü `node test/runtime/preset-readiness.mjs dist` (derlemeden sonra `apps/omnitron` dizininden çalıştırılır), önbelleğe alınmış PostgreSQL ve MinIO ön ayar imajlarını gerektirir. Ağı veya yayımlanmış portu olmayan, sınırlı CPU/bellek ve bellek destekli veriye sahip yalnızca özel konteynerler oluşturur ve sonrasında tam olarak o konteynerleri kaldırır.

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

Her girdi için iki biçim desteklenir:

- **Ön ayar kısayolu** — `{ preset: 'postgres', config?: {...} }`. Ön ayar kayıt defteri tam bir `IServiceRequirement` yapısına genişler.
- **Tam gereksinim** — özel servisler için doğrudan `IServiceRequirement` nesnesi.

### Yerleşik ön ayarlar {#built-in-presets}

| Ön ayar | Tür | Varsayılan portlar | Notlar |
| ------- | --- | ------------------ | ------ |
| `postgres` | veritabanı | `5432` | Yapılandırılabilir eklentiler, veritabanları, sürüm |
| `redis` | önbellek | `6379` | Yapılandırılabilir maxmemory politikası |
| `minio` | depolama | `9000` (API), `9001` (konsol) | Bucket'lar, kota, genel/özel |
| `openresty` | ağ geçidi | `8080` | `configDir` bağlar, çalışırken yeniden yüklenebilir Lua |
| `tor` | daemon | yapılandırılabilir | Hidden service (gizli servis) desteği |

Ön ayarlar sürümlenir: omnitron sürümünü yükseltmek ön ayar varsayılanlarını değiştirebilir, ancak her proje kendi ekosistem yapılandırmasını sabitler.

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

Geriye dönük uyumluluk için hâlâ çalışır, ancak bundan sonrası için birleşik `services: { ... }` eşlemi (map) standart biçimdir.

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

Çözümleyici bunu ekosistem düzeyindeki bildirimle birleştirir ve uygulama bazlı ortam değişkeni (env) enjeksiyonunu üretir.

### Kısayol boolean değerleri {#shorthand-booleans}

| Bildirim | Etki |
| -------- | ---- |
| `"database": true` | Paylaşılan Postgres içinde bu uygulama için otomatik olarak bir veritabanı oluşturur; `DATABASE_URL` enjekte eder |
| `"database": { "dialect": "mysql" }` | Lehçe (dialect) ipucu (ön ayar mimarisi alternatifleri destekler; bugün yalnızca `postgres` yerleşik olarak sunulmaktadır) |
| `"redis": true` | Paylaşılan Redis konteynerinde otomatik olarak bir Redis DB indeksi atar; `REDIS_URL` enjekte eder |
| `"s3": true` | Paylaşılan MinIO üzerinde varsayılan bucket (`image` / `docker.image` ile sabitlenmedikçe birlikte gelen MinIO Dockerfile'ından derlenir) |
| `"s3": { "bucket": "X", "quota": "10gb" }` | Kotalı adlandırılmış bucket |

`database.dedicated` ve `redis.dedicated`, gelecekteki uyumluluk için TypeScript arayüzünde mevcuttur ancak çözümleyici tarafından **okunmaz** — bir stack içindeki her uygulama tek bir PostgreSQL konteynerini (ayrı veritabanları) ve tek bir Redis konteynerini (ayrı DB indeksleri) paylaşır. Bir uygulama yalıtılmış bir sunucu gerektirdiğinde ayrı bir stack veya açık bir `serviceOverrides.external` ana makinesi kullanın.

### Özel altyapı {#custom-infrastructure}

Ön ayarların ötesinde altyapıya ihtiyaç duyan uygulamalar için, `infrastructure: { <name>: {...} }` altında tam bir `IServiceRequirement` bildirin.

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

Uygulama başlangıçta tam olarak `SEARCH_URL=http://localhost:9200` ve `SEARCH_API_KEY=<decrypted value>` değerlerini alır.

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

`networkMode` değerini stack düzeyinde veya ortam değişkeni aracılığıyla ayarlayın; çözümleyici eşleşen varyantı seçer.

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

**Altyapı kapısı** (`infrastructure-gate.ts`), `critical: true` olan her servis sağlıklı hale gelene kadar uygulamanın başlatılmasını engeller. Kritik olmayan servisler en iyi çaba (best-effort) esasına göre çalışır.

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

- `external: { host, ports, secrets?: Record<string, string | SecretRef> }` — sağlamayı devre dışı bırakır, mevcut bir sunucuya işaret eder.
- `docker: { ... }` — Docker yapılandırmasını geçersiz kılar.
- `bareMetal: { ... }` — bare-metal yapılandırmasını geçersiz kılar.
- `startupTimeout?: number` — başlangıç hazırlık zaman aşımını (ms) geçersiz kılar.
- `disabled: true` — bu stack için bu servisi tamamen atlar.

Geçersiz kılmalar, `<appName>/<serviceName>` anahtarları kullanılarak uygulama kapsamlı da tanımlanabilir:

```typescript
serviceOverrides: {
  // Only the analytics app's search uses a custom image:
  'analytics/search': { docker: { image: 'opensearch:2.x' } },
}
```

## Docker sağlayıcısı {#docker-provider}

Docker, `dev` / `test` yığınları için varsayılan sağlayıcıdır. Sağlayıcı:

1. İmajı çeker (yerelde mevcut değilse).
2. Eksikse konteyner ağını oluşturur.
3. Bildirilen portlar / birimler / ortam değişkenleriyle konteyneri başlatır.
4. Sağlıklı duruma gelene kadar (veya `startupTimeout` süresince) Docker'ın sağlık kontrolünü yoklar.
5. Çözümleyiciye `ContainerState` bilgisini raporlar.

Konteyner yaşam döngüsü uzlaştırılır — sağlayıcı, bildirilen servislerin
çalışan konteynerlerle eşleştiğini periyodik olarak doğrular. Sapma gösteren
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

Dikkat: `volumes` bir dizi değil **eşleme** (`name → path | spec`)
yapısındadır ve konteyner ortam değişkenleri `env` değil `environment`
alanındadır. `privileged` / `capabilities` alanı yoktur.

### Konteyner kaynak sınırları {#container-resource-limits}

`docker.resources`, servis konteynerlerine ve Docker uygulamalarına aynı
ayırıcı üzerinden uygulanır:

```typescript
resources: {
  memory: '512m',
  memoryReservation: '256m',
  cpus: 0.5,
  shmSize: '64m',
}
```

Bellek boyutları Docker'ın ikili birimlerini kullanır. Pozitif bir RAM sınırı
veya rezervasyonu en az 6 MiB olmalıdır; bir rezervasyon sıfır olmayan katı
sınırı aşamaz. Rezervasyon katı bir üst sınır değil, esnek bir hedeftir. Sıfır
bellek veya CPU değeri ilgili sınırı kaldırır; takas alanını (swap)
yapılandırmaz. CPU değerleri sonlu, negatif olmayan ve nano CPU cinsinden tam
olarak temsil edilebilir olmalıdır. Sıfır paylaşımlı bellek boyutu Docker'ın
varsayılanını seçer. Üst düzey `docker.shmSize` mevcut olduğunda
`docker.resources.shmSize` değerini geçersiz kılar.

Doğrulama; ağlar, birimler veya konteynerler oluşturulmadan önce çalışır.
Oluşturma sonrasında Omnitron, CPU kotası geçersiz kılmaları da dahil olmak
üzere gerçek Docker `HostConfig` yapılandırmasını kontrol eder; yalnızca
hedeflenen belirtim etiketi, sınırların uygulandığının kanıtı değildir. Aynı
gözlem, altyapı uzlaştırması ve devir kabulü süreçlerine de katılır.

**Mevcut dağıtımlar:** önceki sürümler, kaynak bildirimlerini Docker'a iletmeden
tutabiliyordu. Uzlaştırma artık durum bilgisi tutan servisler dahil olmak üzere
bu konteynerleri yeniden oluşturma gerektirenler olarak raporlar. Bir bakım
penceresinden önce planı, adlandırılmış birimleri, imaj sabitlemelerini ve
gerçek sınırları inceleyin. Bir arka uç devri, uyumsuz altyapıyı sessizce
kabul etmek yerine reddetmelidir; yeniden oluşturma gerektiğinde yeni konteyner
kimlikleri beklenir. Mevcut adlandırılmış birimler yeniden kullanılır, ancak
konteyner değiştirme işlemi servisi kesintiye uğratır.

### `IVolumeMount` {#ivolumemount}

```typescript
interface IVolumeMount {
  source:    string;     // host path (bind mount) or named volume
  target:    string;     // path inside the container
  readonly?: boolean;
}
```

Adlandırılmış birimler talep üzerine oluşturulur ve konteyner yeniden
başlatmalarında korunur. Bağlama (bind) noktaları konak yollarını birebir okur.

## Bare-metal sağlayıcısı {#bare-metal-provider}

`prod` yığınları için (veya Docker istemediğiniz herhangi bir yerde) bare-metal
sağlama ipuçları bildirin. Bunlar Omnitron'a servisi hedef konakta nasıl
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

Yönetmediğiniz harici bir konak için `external: { host, ports }` içeren bir
yığın `serviceOverride` yapılandırmasını tercih edin (aşağıya bakın) — bu,
sağlamayı devre dışı bırakır ve yalnızca bağlantıyı kurar.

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

Burada bir servis keşif katmanı yoktur (`consul` / `k8s` sağlayıcısı
bulunmaz) — bare-metal yapılandırması kurulumu ve disk üzerindeki düzeni
tanımlar. Canlı harici uç noktalar `serviceOverrides.external` üzerinden bağlanır.

### Konak paketlerini izleme {#tracking-host-packages}

Konak bağımlılıklarını, onları tüketen bare-metal varyantının altında bildirin. Örneğin, sistem Tor vekil sunucusu kullanan bir servis, konak dağıtımı için kararlı sürümü izleyebilir.

```json
{
  "apt": {
    "latest": ["tor", "tor-geoipdb"],
    "repository": "https://deb.torproject.org/torproject.org"
  }
}
```

İsteğe bağlı HTTPS deposu `<VERSION_CODENAME>/main` ikili kanalını seçer. Bunu düğüm üzerinde kapsamı belirlenmiş bir `Signed-By` anahtarıyla yapılandırın. Bir depo belirtilmediğinde konağın APT ilkesi adayı seçer. `Requires=tor@default.service` gibi bir systemd bağımlılığı servisleri sıralar ve paket sürümü kısıtlaması taşımaz.

`omnitron infra inspect <project>/<stack>` yerel dizinleri okur ve kurulu ile aday sürümleri, paket tutmalarını (holds) ve kaynak uyuşmazlıklarını raporlar. Yöneticiler aynı kanıtları Console'da **Stacks → Diagnose → Inspect hosts** altında okuyabilir. Yığın sağlaması, sürümleri çözümlemeden önce paket listelerini ayrıcalıksız, özel bir `0700` APT durum dizininde yeniler. Önizleme tüm yeni geçişli bağımlılıkları listeler. Sağlama, seçimi tekrar kontrol eder ve kaldırmaları, sürüm düşürmeleri, diğer kurulu paketlerdeki değişiklikleri veya değişen bir bağımlılık kümesini reddeder. Paket bakımcısı betikleri servisleri yeniden başlatabilir; bu nedenle canlı bir yükseltmeyi bakım penceresi içinde gözden geçirin. Paket kontrolleri inceleme ve sağlama sırasında çalışır. Dağıtımlar arasında güncellemelere ihtiyaç duyduğunuzda konak üzerinde zamanlanmış yama bakımı yapılandırın.

Dağıtım paketleri yerine doğrulanmış arşivler olarak sunulan bare-metal servisler için `binaryRelease` (`name`, `version`, `executables` ve `url`, `sha256` ile isteğe bağlı `directory` içeren mimari bazlı `archives[arch]`) bildirin. Sağlama, arşiv özetini doğrular ve konağın Python 3.9+ doğrulayıcısını kullanarak çalıştırılabilir dosyaları `/opt/omnitron/binaries/<name>/<version>` altına çıkarır.

Docker `tor` ön ayarı ayrı bir paket yaşam döngüsüne sahiptir. Alpine 3.24 giriş noktası, konteynerde zaten bir paket kurulu olduğu durumlar dahil olmak üzere, başlangıçta Tor'u kararlı daldan çözümler. Çalışan süreçler yeniden başlatılana kadar mevcut ikili dosyalarını korur. Sistem vekil sunucusunu ve onion ağ geçidini bağımsız olarak inceleyin.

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

Sağlık durumu, yalnızca konteyner `running` durumundayken güncel bir Docker
yoklamasıdır. Durdurulmuş, duraklatılmış veya yeniden başlatılan bir konteyner
yaşam döngüsü durumunu ve `health: none` değerini raporlar; Docker'ın önceki
çalıştırmadan kaydettiği yoklama güncel bir karar olarak yeniden kullanılmaz.
`startedAt` ve `healthCheck` (`{ completedAt, exitCode }`),
`IStackInfraStatus['services'][name]` üzerinde yalnızca konteyner `running`
durumundayken, `exitCode` güvenli bir tam sayı olduğunda ve nanosaniye
duyarlıklı karşılaştırma `completedAt >= startedAt` koşulunu doğruladığında
doldurulur — önceki bir konteyner örneğinden kalan yoklamalar aynı milisaniye
içinde olsa bile atılır. `healthCheck`, tamamlanan son yerel yoklama için
tanılama üst verisidir (toplu `health` değerinden farklıdır ve daha yeni bir
yoklama tamamlanmadığı sürece yoklamalar arasında tekrarlanabilir). Koruma
kabulü ve `doctor` (`infra.health-probe`) güncel yerel yoklamaları zorunlu
kılar: mevcut `(containerId, startedAt)` için tamamlanan en son yoklama
eksikse, bayatsa (varsayılan olarak 60 saniyeden veya `interval + timeout`
süresinden eskiyse) ya da başarısız olmuşsa (`exitCode !== 0` veya
`failingStreak > 0`), Docker'ın toplu `healthy` dizesi artık yeterli değildir;
koruma ön kontrolü, aksi halde sağlıklı olan değişmemiş bir konteyner
neslinde bayat veya başarısız bir yoklama bulunduğunda `probe-pending` raporlar
(başlatma sonrası kabulün gözlem süresi içinde beklemesine olanak tanır) ve
yoklama kanıtı oluşturulamadığında `probe-unverified` ile engeller. Çıkış
hataları, OOM sonlandırmaları ve nedenleri `error` alanında kullanılabilir
olmaya devam eder. Aynı okuma CLI, Console (**Not ready**) ve topolojiyi besler.

Yerel bir Docker arka plan programı yeniden başlatıldıktan sonra, `255` koduyla
çıkış yapmış olan korunan `always`/`unless-stopped` konteynerleri, bir kardeş
konteyner iki dakika içinde yeniden başlatıldığında otomatik olarak kurtarılır
ve yeniden yüklenen bir checkout ağ geçidi, bağlı ağaçlarını ve Lua baytlarını
yedek çalışanlara karşı doğrular (eski arka uçları köprülemek için
`omnitron stack revalidate --checkout-restart` veya `xec update revalidate`
kullanın).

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

Uzlaştırıcı her 30 saniyede bir ve ayrıca isteğe bağlı olarak (`omnitron infra up` /
`infra down`) çalışır.

### Değiştirilen bildirimlerin uygulanması {#applying-changed-declarations}

Bir projenin yapılandırması yeniden okunduktan sonra, durdurulmuş veya başarısız
olmuş yığınını başlatmak mevcut altyapı bildirimini yeniden çözümler. Yerel yönetici
ve alıcı düğüm bu planı aynı sağlama yolu üzerinden uygular. Mevcut bir gözlemci
yeniden kullanılır; ilk bildirimi kalıcı bir önbellek değildir. Halihazırda çalışan
bir yığını başlatmak eşgüçlü (idempotent) kalır ve yapılandırma değişikliklerini
dağıtmaz.

Değişen bir imaj, ortam değişkeni, bağlama (mount), komut veya yerel sağlık kontrolü
normal spesifikasyon uzlaştırmasından geçer. Yalnızca etkilenen konteynerler
yeniden oluşturulur; değişmeyen servisler yerel kimliklerini korur. Adlandırılmış
birimler (named volumes) yerinde kalır. Veritabanı veya bucket kurulumunun
değiştirilmesi, konteyner spesifikasyonu değişmese bile önceki hazırlık (readiness)
sonucunu geçersiz kılar ve zorunlu kurulumun yeniden başarılı olması gerekir.
Konteyner değiştirme işlemi etkilenen servisi kesintiye uğratabilir: değiştirilmiş
bir bildirimi uygulamadan önce bu kesintiyi planlayın ve veri/şema uyumluluğunu
doğrulayın.

Önceki tanım değiştirilmeden önce adayın tamamı çözümlenir. Önceki sağlık
taramaları, yerel uzlaştırma ve uç nokta temizliği önce boşaltılır. Eşzamanlı
sağlama, durdurma, sahiplik yenileme veya arka uç devri (backend handoff), aynı
yığın için çakışan bir işlemi sessizce onaylayamaz. Başarısız bir yeniden deneme,
tanılama ve yeniden deneme amacıyla gözlemciyi ve kabul edilen istenen durumu
korur. Geçersiz çözümleme önceki tanımı bozulmadan bırakır.

Bir bildirimi kaldırmak gözlemcisini serbest bırakır; o konteyneri veya verilerini
**silmez**. Açıkça kaldırma işlemi, yığına ait kaynaklar için hâlâ olağan gözden
geçirilmiş durdurma yolunu gerektirir. Yalnızca izlemeye yönelik sahiplik
yenilemesi de ayrı kalır: tutulan bir konteynerin spesifikasyonunu değiştiremez.

Yerel yeniden yapılandırmayı, eşgüçlü yeniden denemeyi ve korunan birim
işaretçisiyle gözden geçirilmiş durdurma/başlatmayı sınamak için derlemeden sonra
`apps/omnitron` dizininden `node test/runtime/stack-infrastructure-reconfiguration.mjs dist receipt.json`
komutunu çalıştırın. Test düzeneği önbelleğe alınmış `alpine:3.24` imajından
iki izole konteyner kullanır, hiçbir port yayımlamaz ve doğrulamadan sonra
yalnızca kendi konteynerlerini ve geçici birimini kaldırır.

### Durdurduğunuz bir konteyner geri gelir {#a-container-you-stopped-comes-back}

Operatörlerin ilk karşılaştığı davranış budur ve başka bir şeyle karıştırılması
kolaydır. **Bildirilmiş ancak çalışmayan bir servis bir döngü adımı (tick) içinde
yeniden başlatılır** — durdurduktan en fazla 30 saniye sonra `docker stop` geri
alınmış gibi görünür. Daemon `Service not running — auto-restarting` günlüğünü
kaydeder.

Altyapıya karşı bir kesintiyi yeniden oluşturmaya çalışmadan önce şunu bilmekte
fayda vardır: `docker stop sample-dev-redis` servisi kapalı tutmak yerine yalnızca
bir sonraki uzlaştırma adımına kadar sürer. Konteynerin kendi `RestartCount`
değeri `0` olarak kalır — bunu Docker yapmamıştır — buna karşın `StartedAt`
ilerler; bunu bir Docker yeniden başlatma politikasından bu şekilde ayırt
edersiniz. Bir servisi kapalı tutmak için onu `omnitron infra down` aracılığıyla
durdurun (bu, uzlaştırıcının düzelttiği bir sapma değil, bildirilmiş bir
niyettir) veya daemon'ın yönetmediği tek kullanımlık bir konteyner çalıştırın.

### Ne zaman denemeyi bırakır {#when-it-stops-trying}

Başarısız bir yeniden başlatma üstel geri çekilmeye (exponential backoff) girer:
30 saniyeden başlayıp 15 dakika tavanına kadar iki katına çıkar. Çalışmakta olan
**sağlıksız (unhealthy)** bir konteynerin kurtarılması aynı gecikmeyi kullanır
ve yeni konteyneri henüz sağlıklı hale gelmemiş başarılı bir oluşturma dahil olmak
üzere her yeniden oluşturma girişimini sayar. `starting`, bilinmeyen sağlık durumu
ve başarılı bir oluşturma çağrısı kurtarmayı sağlamış sayılmaz. Zorunlu kurulumda
başarısızlık olmaksızın `healthy` olarak gözlemlenen (veya yerel yoklama
bildirmeyen) çalışan bir konteyner gecikmeyi sıfırlar. Geri çekilme, daemon'ın
tanılama günlüğünde görünür kalır.

Sağlıksız durumdan kurtarma aşağıdakilerin tümünü gerektirir:

- Aynı tam konteyner kimliği ve `StartedAt` için tamamlanmış, başarısız farklı
  Docker yoklamaları; önbelleğe alınmış tek bir sonucu yeniden okumak başka bir
  başarısızlık sayılmaz.
- Söz konusu sağlıksız örneğin ilk geçerli gözleminden bu yana en az 60 saniye
  geçmiş olması ve bu sürenin sonunda veya sonrasında yeni bir başarısızlık
  görülmesi.
- 60 saniyeden eski olmayan, ileri tarihli veya mevcut konteyner başlangıcından
  öncesine tarihlenmemiş bir son yoklama. Eksik veya geçersiz yerel kanıt,
  konteyneri yerinde bırakır ve kurtarmanın neden beklediğini günlüğe kaydeder.
- Süresi dolmuş bir yeniden deneme gecikmesi ve kaldırmadan hemen önce taze bir
  yerel inceleme. İyileşmiş, yeniden başlatılmış veya değiştirilmiş bir konteyner
  bu kararı iptal eder.

Docker'ın kendi `restarting` durumu kendi yerel yeniden başlatma politikasına
bırakılır. Otomatik sağlık kurtarma ve olağan sağlama aynı konteyner başına
mutasyon kilidini kullanır ve izleme sahipliği devredilmeden önce her ikisi de
boşaltılır. Yalnızca eşleşen Omnitron ayırma etiketlerine sahip birebir yerel
kimlik kaldırılabilir. Yoklama komutu çıktısı `healthCheck` alanının dışında
tutulur; meta veriler yalnızca tamamlanma zamanını ve çıkış kodunu içerir,
böylece komut çıktısı bu tanılama alanı üzerinden sızamaz.

Arka uç devri, yerel başarısızlık kanıtlarını ve yeniden deneme gecikmelerini
korur. Daha eski bir anlık görüntüyü içe aktarmak yeni bir doğrulama penceresi
başlatır: geçmiş yoklama sayıları ayrı başarısızlıkları kanıtlayamaz. Daha eski
bir arka uca geri dönüş (rollback), o sürümün kurtarma politikasını geri yükler;
daha yeni güvenlik garantilerini korumaz.

Docker'ın gerçek yoklama zaman damgalarını ve geçen tolerans süresini doğrulamak
için derlemeden sonra `apps/omnitron` dizininden
`node test/runtime/native-health-recovery.mjs dist` komutunu çalıştırın. Bu test,
0,25 CPU, 32 MiB bellek ile ağ, port veya birim olmadan tek bir tek kullanımlık
konteynerde önbelleğe alınmış `alpine:3.24` imajını kullanır. En az 60 saniye
boyunca gerçek başarısızlık ve kurtarmayı gözlemler, ardından yalnızca kendi
konteynerini kaldırır.

## Hayalet uç nokta temizleyicisi {#phantom-endpoint-janitor}

Çöken veya kaldırılan uygulamalar durum deposunda (state store) bayat ortam
enjeksiyonları bırakır. Hayalet temizleyici (phantom janitor) bunları temizler:

- Yalnızca kaldırılan uygulamalar tarafından referans verilen uç noktalar →
  hayalet (phantom) olarak işaretlenir.
- Saklama penceresinden eski hayalet uç noktalar durum deposundan silinir.
- Altta yatan Docker konteynerleri açıkça talep edilmedikçe kaldırılmaz
  (operatör verileri saklamak isteyebilir).

## Altyapıda gizli bilgiler {#secrets-in-infrastructure}

Her servis için `secrets` aracılığıyla bildirilir:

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
`{ secret: 'X' }` ise daemon'ın şifrelenmiş gizli bilgi deposundaki
(`omnitron secret set X ...`) bir anahtara başvurur. Gizli bilgiler
**enjeksiyon zamanında** çözümlenir — asla diske yazılmaz.

## Servis başına sağlık kontrolleri {#health-checks-per-service}

Sağlık kontrolü, iç içe yoklama blokları kümesi değil, tek bir ayrıştırılmış
`{ type, target }` çiftidir:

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
    resultProfile?: 'strict-v1';     // opt-in: process-group watchdog + streaming jq duplicate-field rejection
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

Dört yoklama türü — `http`, `tcp`, `command` ve `jsonrpc` (JSON-RPC 2.0
daemon'ları ve RPC düğümleri için). Altyapı kapısı (infrastructure gate),
bağımlı uygulamalar için başlatma kapısının ne zaman açılacağına karar vermek
üzere bunları kullanır.

### Sınırlandırılmış JSON-RPC yoklamaları ve özel yoklama hesapları {#bounded-jsonrpc-probes}

JSON-RPC sağlık kontrolleri, siz `boundedProbe: true` seçeneğini
etkinleştirmedikçe mevcut `CMD-SHELL` komutlarını ve `containerSpecHash`
değerlerini korur (açıkça tanımlanmış bir `docker.healthCheck` her zaman
önceliklidir). `boundedProbe` ayarını değiştirmek değiştirilemez Docker sağlık
kontrolünü değiştirir ve her iki yönde de gözden geçirilmiş konteyner değişimi
gerektirir (`--infrastructure preserve` spesifikasyon uyuşmazlıklarını reddeder):

- **Bütçelenmiş zaman aşımları ve güvenli `curl` bayrakları:** Dış Docker
  `timeout >= 2ms` gerektirir (varsayılan `'10s'`). Omnitron toplam aktarım
  süresini Docker zaman aşımının %80'i, bağlantı zaman aşımını ise bunun yarısı
  ve en fazla `2s` olacak şekilde bütçeler (en az `1ms`; örn. `10s` → `2s`
  bağlantı, `8s` `--max-time`) ve `curl -q -sf --globoff --noproxy '*'`
  komutunu çalıştırır (`.curlrc`, proxy'ler ve URL globbing devre dışı
  bırakılır). `requireResult` olmadan dış kabuğu `exec curl ... --output /dev/null`
  ile değiştirir.
- **Sıkı JSON-RPC 2.0 doğrulaması (`requireResult: true`):** Konteyner içinde
  `boundedProbe: true`, `curl` 8.4+ ve `jq` gerektirir. Yanıt boyutunu
  `--max-filesize 65536` (64 KiB) ile sınırlar ve curl çıkış kodu `0`, HTTP
  `200` ile tek bir JSON-RPC 2.0 nesnesini (`jsonrpc == "2.0"`, `id == "health"`,
  `error` alanı yok, `has("result")`, `.result != null` — `false` ve `0`
  geçerlidir — ve sonlu sayılar) doğrular. Eksik `jq` yoklamayı başarısız kılar;
  gövde ve ayrıştırma hataları, yoklama çıktısının sızmaması için atılır.
- **Sıkı akış profili (`resultProfile: 'strict-v1'`):** `boundedProbe: true`,
  `requireResult: true`, dış Docker `timeout >= 1s`, POSIX `/bin/sh`, `curl` 8.4+,
  `jq` 1.7+ (`--stream`), GNU coreutils `timeout` (`--foreground` olmadan süreç
  grubu sinyallemesi) ve sonlanan alt süreçleri toplayan bir konteyner init
  süreci gerektiren isteğe bağlı sıkılaştırmadır. `curl` Docker zaman aşımının
  %70'ini alır (`--max-filesize 65536`), %80'deki bağımsız
  `LC_ALL=C timeout --signal=KILL` gözcüsü tüm süreç grubunu (takılan bir `jq`
  ayrıştırıcısı dahil) sonlandırır ve `jq -ne --stream`, `jq` bunları
  birleştirmeden önce yinelenen üst düzey zarf alanlarını (kaçış dizili
  yazımlar ve ayrık nesne değerleri dahil), `> 64` iç içe geçme derinliğini ve
  sonlu olmayan/NaN sayıları reddeder. `resultProfile` değerinin atlanması,
  mevcut oluşturulan komutları bayt bayt korur.
- **Kasa tarafından sağlanan yoklama kimlik bilgileri (`probeNetrcFile` / `probeNetrcAuth`):**
  Kimlik bilgilerini
  [`omnitron secret sync-probe-netrc <name> --key <key>`](./cli.md#secrets-encrypted-at-rest)
  ile sağlayın veya döndürün; bu komut `$OMNITRON_HOME/probe-netrc/<name>/health.netrc`
  dosyasını (`0700` izinli bir dizin içinde `0600` olarak) yazar. **Üst dizini**
  `docker.volumes` içinde salt okunur olarak bağlayın (`readonly: true`; hiçbir
  zaman doğrudan dosya bağlaması yapmayın, çünkü bu atomik döndürmeler sırasında
  eski inode'u sabitler), ardından `probeNetrcFile: "<mountTarget>/health.netrc"`,
  `probeNetrcAuth: "basic" | "digest"`, `boundedProbe: true` ayarlarını yapın ve
  satır içi `auth` alanını belirtmeyin. Çerez ile kimlik doğrulaması yapan
  daemon'lar özel bir `command` veya `docker.healthCheck` gerektirir.

## API ağ geçidi entegrasyonu {#api-gateway-integration}

`gateway` yapılandırıldığında (ön ayarlı veya özel), Omnitron `configDir`
dizininizden ve otomatik oluşturulan upstream haritalarından (`gateway-render.ts`
ve `presets/gateway-openresty.ts` tarafından işlenir) bir OpenResty
yapılandırması oluşturur.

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
nginx yapılandırmasının değişmeyeceği anlamına gelir — oluşturulan upstream
haritası her zaman geçerli konumu gösterir. Yerel Unix alan soketlerine
yönlendirme yaparken `GATEWAY_UPSTREAM_TRANSPORT=unix` ayarını yapın; Omnitron
koşullu ana bilgisayar TCP güvenlik duvarı kurallarını yalnızca TCP upstream'ler
gerektirdiğinde açar.

## Ana makine sahipliğinde genel ingress {#host-owned-public-ingress}

Çok kiracılı üretim Linux ana makinelerinde `OmnitronInfra`, uygulama yığınlarından ve arka plan servisi (daemon) yeniden başlatmalarından bağımsız olarak tek bir genel OpenResty konteynerine sahiptir. Bu konteyner özel `omnitron.host-ingress.*` etiketlerini taşır ve yığın sökme işlemlerinin ya da sıradan `infra down` komutlarının onu hiçbir zaman seçmemesi için `omnitron.managed`, proje ve yığın etiketlerini kasıtlı olarak içermez. Durum verileri ve özel değişmez sertifika anlık görüntüleri `~/.omnitron/host-ingress` dizininde bulunur (kısıtlayıcı izinlerle yedekleyin); yayınlama işlemi `@sha256:...` özetiyle (digest) sabitlenmiş bir imaja karşı `--pull never`, bir Linux `flock` kilidi ve sınırlandırılmış konteyner kaynak limitleri (`1` işçi, `1` CPU, `256 MiB` RAM, `64` PID, `64 MiB` tmpfs) kullanır.

Ana makineyi bir kez yapılandırın (ayarlar yapılandırmadan sonra değiştirilemez; kontrol dinleyicisi yalnızca `127.0.0.1` adresine bağlanır):

```bash
omnitron --json infra ingress configure host.json
```

`host.json` dosyası `image` (`openresty/openresty@sha256:...`), `httpPort`, `httpsPort`, `controlPort`, `certificateRoot` ve `proxyPolicy` (`{ "mode": "cloudflare-only", "trustedCidrs": [...], "allowLoopbackProbes": false }` veya `{ "mode": "direct", "trustedCidrs": [] }`) alanlarını belirtir. Bilinmeyen HTTP ana makineleri ve bilinmeyen TLS SNI istekleri reddedilir.

Uygulamalar rotaları, tam `(project, stack, app)` sahip demeti (tuple) ile anahtarlanan karşılaştır-ve-değiştir (compare-and-swap) nesilleri üzerinden yayınlar (`expectedGeneration: null` yalnızca ilk yayınlamada kullanılır; yukarı akışlar doğrudan `127.0.0.1` veya `::1` ile sınırlandırılmıştır; `maxBodyBytes` varsayılan olarak `16 MiB` olup `1–128 MiB` aralığındadır):

| Komut | Etki |
| ----- | ---- |
| `omnitron --json infra ingress status` | Salt okunur durum: `generation`, `observedGeneration`, `applications`, `ownerRevisions`, `recoveryPending` |
| `omnitron --json infra ingress check <manifest>` | Salt okunur kabul kontrolü (sahiplik, ayrılmış portlar, şema, sertifika SAN/anahtar eşleşmesi; `nativeConfigValidated: false` bildirir) |
| `omnitron --json infra ingress validate <manifest>` | `current` bağlantısını değiştirmeden değişmez hazırlama (staging) + gerçek `nginx -t` (`nativeConfigValidated: true`, `ownerRevision` döndürür) |
| `omnitron --json infra ingress apply <manifest>` | Atomik sembolik bağ yayınlama + geri döngü (loopback) nesil onayı (`preparedOwnerRevision` ve başlangıçtaki eski `takeover` seçeneğini destekler) |
| `omnitron --json infra ingress remove <manifest>` | Diğer kiracıları koruyarak bir `(project, stack, app)` sahibini kaldırır |
| `omnitron --json infra ingress restore <manifest>` | Diğer kiracıları etkilemeden bir sahibi `expectedGeneration` + `expectedOwnerRevision` koruması altında `fromGeneration` nesline geri döndürür |
| `omnitron --json infra ingress rollback-takeover <manifest>` | İkinci bir kiracı katılmadan önce başlangıçtaki sıra-1 eski kaynak devrini geri alır |
| `omnitron --json infra ingress recover` | Bir çökmeden sonra yarıda kesilmiş bir yayınlama veya devralma (takeover) günlüğünü tamamlar ya da geri alır |

Diğer kiracıları rahatsız etmeden bir dağıtım sırasında tek bir kiracıyı bakıma almak için alan adlarını, TLS ve `reservedPorts` ayarlarını koruyun ve konumlarını `[{ "path": "/", "deny": 503 }]` ile değiştirin (`503`, `Retry-After: 60`, `Cache-Control: no-store` yanıtı verir). Uygulama sahipliğindeki bir ana makine ağı (host-network) kaynağından ilk geçiş için, ilk `validate`/`apply` işleminde bir `takeover` tanımlayıcısı (`containerId`, `containerName`, `expectedLabels` ve sabitlenmiş yaprak DER `certificateSha256` yoklaması) sağlayın; `stack start --infrastructure preserve --dry-run` doğrulanan öncül yapıyı `retainedIngress` altında izler. Tam bir `stack stop` komutu artık rotaları geri çekildikten sonra orijinal projeyi kaldırmayı tamamlayabilir; bu sırada daha sonraki hizmet veren nesli, etkin ana makine vekil sunucusunu ve kullanımdan kaldırılmış öncül kimliğini doğrularken tamamlanmamış bir durdurma sırasında otomatik yeniden oluşturmayı engeller. Bkz. [HOST-INGRESS.md](https://github.com/omnitron-dev/omni/blob/v0.4.48/apps/omnitron/HOST-INGRESS.md).

## Depolama kökleri ve toplu rezervasyonlar {#storage-roots-and-batch-reservations}

Yerel birimleri veya MinIO nesne depolamasını büyüten uzun süreli işler, boş disk alanı
için yarışmak yerine denetleyiciye ait SQLite rezervasyonları üzerinden kapasite
koordinasyonu yapabilir. VM imajları, yedekleyici depolama (backing storage) ve geçici
çalışma (scratch) dizinleri için örneğe özgü yerel dosya sistemi kimliklerini
(`device` + `inode`)
`omnitron storage roots [--vm <path>] [--backing <path>] [--scratch <path>] [--native] (--check | --review <digest>)`
komutuyla kaydedin (başlangıç değerleri `OMNITRON_STORAGE_VM_ROOT`,
`OMNITRON_STORAGE_BACKING_ROOT` ve `OMNITRON_STORAGE_SCRATCH_ROOT` üzerinden
beslenebilir; `SavedDaemonConfig.storageRoots` altında kalıcı olarak saklanır ve hiçbir
zaman RPC daemon ayarlarında dışa açılmaz). Sanal depolama köklerinin yapılandırıldığı
yönetilen bir ana daemon üzerinde bu aynı kökler
[denetleyici metrikleri rezerv korumasını](./observability.md#metric-persistence-and-confirmation)
da etkinleştirir.

Üç herkese açık alt yol, paylaşılan kabul, bütçe ve güvenilir çalışan
(trusted-worker) bağlama yardımcılarını dışa açar:

- **`@omnitron-dev/omnitron/storage-batch`** (`runStorageBatch`,
  `bindStorageJob`, `openStorageJournal`, `StorageJournalFullError` ile
  `StorageDeclineOptions`, `StorageRecoveryOptions`, `StorageJobKey`,
  `StorageRecovery`, `StorageObligation` tipleri) — paylaşılan cihazlar, bağlama
  noktası (mount) başına sınırlar ve VM/yedekleyici/scratch kökleri genelindeki tepe
  büyüme miktarını rezerve eder (`minio-data` üzerindeki `2x` büyümeyi hesaba katarak),
  her toplu işi taze bir gözleme karşı gönderir (`OmnitronInfra.observeStorage`,
  `reserveStorage`, `submitStorage`, `settleStorage`) ve bekleyen biletleri denetleyici
  yeniden başlatmaları boyunca korur. Kapasiteyi serbest bırakmadan önce
  `submitStorage`/`settleStorage` üzerinde birebir bilet eşitliği ve mevcut sahip ile
  topolojiyle eşleşen taze bir yazma sonrası gözlem
  (`settleStorage({ ticket, outcome, snapshot })`) zorunlu kılmak için `StorageBatch`
  üzerinde `observedSettlement: true` parametresini geçin (eski bir denetleyici
  döndürülen kiralamada `observedSettlement: true` değerini atlarsa, `runStorageBatch`
  korumasız bir yazmaya geri dönmek yerine gönderilmemiş rezervasyonu iptal eder ve
  `{ state: 'reconcile', batch }` döndürür). Sürümlendirilmiş toplu işler
  `reserveStorage` sırasında 64 karakterli hex `jobVersion` ve `withdrawalDigest`
  gönderir (`withdrawalDigest` ayarlandığında `snapshot.readyDecline === true`
  gerektirir) ve talep etme/yürütme veya kapatma öncesinde hem `reserveStorage` hem de
  `submitStorage` sonrasında `storageStatus` üzerinden `outstandingVersionDigest`,
  `withdrawalDigest` ve `outstandingTopology` değerlerini doğrular;
  `withdrawalDigest` ayarlandığında kapasite retleri (`insufficient` / `expired` dahil
  `paused_capacity`), döndürülen kiralamada eksik `observedSettlement: true` veya
  dağıtım öncesi bilet süresinin dolması durumlarında rezervasyon tutulur ve
  `declineReady` geri çekilmeyi doğrulayıp revizyonu ilerletene kadar
  `{ state: 'reconcile', batch }` döndürülür. Çalışma zamanı yeniden başlatma hazırlığı,
  geri alma bekletmesi veya arka uç devri öncesinde `OmnitronDaemon`,
  `StorageAdmission.assertDrained()` çağrısı yapar ve kapatılmamış herhangi bir
  depolama bekletmesi olduğu sürece devri reddeder. Kayıp bir yanıttan sonra, yeniden
  kapatmadan veya göndermeden önce `OmnitronInfra.storageStatus` üzerinden mutabakat
  yapın.
- **`@omnitron-dev/omnitron/runtime-space`** (`runtimeReserveBytes`,
  `minioHeadroom`, `storageMargin`, `RuntimeCopyRefused`) — dosya sistemi başına
  rezervi (1–8 GiB aralığına sınırlandırılmış 1/64 kapasite) ve MinIO yazma payını
  (boyutu bilinmeyen parçalar için %1 taban artı 1 GiB veya bilinen boyutlu parçalar
  için `2x`) hesaplar ve rezerv kontrolleri bir kopya oluşturmadan önce işlemi
  reddettiğinde `omnitron --json backend install` tarafından üretilen
  `RuntimeCopyRefused` (`kind: 'runtime-copy-refused'`) hatasını dışa açar. Console
  üzerindeki **Containers → Check space** ve `omnitron doctor --volumes-only` bu aynı
  payları okur.
- **`@omnitron-dev/omnitron/storage-bootstrap`** (`startStorageBootstrap`,
  `StorageBootstrapOptions<Approval>`, `StorageExecutor<Approval>`) — güvenilir sahip
  süreç içinde **yeni**, adanmış ve tek örnekli bir kurulu `BootstrapProcess` başlatır
  ve mevcut bir çalışana katılmadan ya da çalışan dışa aktarımlarından veya
  yapılandırmadan yürütücüler keşfetmeden kurulu Titan örneğine tek talepli
  (single-claim) bir `StorageExecutor` bağlar. Katı bir 9 anahtarlı seçenek nesnesini
  doğrular (orijinal etkin girdi olarak `bootstrapPath`, `processName`, bir sürüm
  takma adı `defineSystem().name` değerinden farklı olduğunda isteğe bağlı
  `definitionName`, birebir `root` yapıcısı, `entry.mode === 'bootstrap'` ile canlı
  doğrulanmış `InstalledRuntimeContext`, tek talepli `executor`, nullish olmayan
  `approval`, isteğe bağlı `recoveryId` ve her başlangıç sınırında çağrılan bir
  `current()` canlılık/kiralama denetimi). Bekleme (standby) modunu, `requestOnly`,
  `activation: 'after-ready'`, `portOffset`, `bundledModulePath`, çok örnekli havuzları
  veya eksik `afterCreate` kancasını reddeder. `afterCreate(app, ModuleClass)` öncesinde
  `executor.prepareAttachment(app, root, approval, recoveryId)` çalıştırır, `finally`
  bloğunda her zaman `cancel()` çağırır ve `{ staged: true }` olduğunda `attached`
  sonucunu bekler, yürütücüyü yalnızca doğrulanmış `attached === true` durumunda açık
  tutar ve ret, hata veya `shutdown()` durumlarında idempotent tek seferlik kapatma
  temizliğini garanti eder.

### Güvenilir depolama işleri ve sınırlı yerel günlük {#trusted-storage-jobs}

Çalışan çökmelerini çift yürütme yapmadan veya rezerve edilmiş kapasiteyi vaktinden
önce serbest bırakmadan atlatması gereken güvenilir zamanlayıcılar için
`openStorageJournal` ile `bindStorageJob` işlevlerini eşleştirin (bkz.
[storage-jobs.md](https://github.com/omnitron-dev/omni/blob/v0.4.48/apps/omnitron/docs/storage-jobs.md)):

- **İlke sabitleme (`StorageJobPolicy`) ve kapsam ön kontrolü (`doctor --storage-job`)**:
  `project`, `stack`, `job`, `expectedOwner`, en fazla `32` benzersiz `(service, role)`
  hedefi (`'postgres-data' | 'postgres-wal' | 'minio-data'` içinde `role`, 64 karakterli
  hex `containerId`, `startedAt`, mutlak `mount`, pozitif `maxBytes`) ve isteğe bağlı
  `maxScratchBytes` değerlerini sabitler. Herhangi bir `'postgres-data'` sabitlemesi
  aynı `service` için eşleşen bir `'postgres-wal'` sabitlemesi gerektirir (ve tersi de
  geçerlidir). Alan rezerve etmeden veya yazma işlemi göndermeden bir
  `OmnitronInfra.observeStorage()` çağrısına karşı ilke kapsamını doğrulamak için
  `omnitron --json doctor --storage-job <policy.json>` (`<= 128 KiB`, çağıranın
  sahipliğinde, bağlantı veya grup/genel yazma izni olmadan; `--compare-volumes` ile
  birbirini dışlar) komutunu çalıştırın (1 tabanlı hedef sıra numaralarıyla
  `data.jobCoverage`, `'scratch'`, `writeVerified: false` ve eksik kapsam durumunda
  `infra.storage-job` bulgusu).
- **Çalışma zamanı ve dosya sistemi değişmezleri (`openStorageJournal`)**:
  `node:sqlite` modülünü tembel (lazy) yükler ve **POSIX + `enableDefensive` ve
  `StatementSync.prototype.iterate` özelliklerine sahip `node:sqlite`** gerektirir (test
  edilen temel sürüm: **Node.js 24.13.0**). Günlük yolu, `process.getuid()` sahipliğindeki
  `0700` izinli bir dizin içinde sembolik bağ içermeyen kurallı (canonical) bir yol
  olmalı, `0600` izinli tek bağlantılı bir dosyaya (`umask 077` önerilir) ve SQLite
  dışında saklanan kararlı 32 baytlık bir `integrityKey` anahtarına (`close()` sırasında
  sıfırlanır) sahip olmalıdır. Sağlama (provisioning) sırasında **bir kez**
  `create: true` geçin ve normal başlangıçlarda bunu atlayın. Tüm üst veriler ve yuva
  başına kayıtlar sabit genişlikte doldurulur (padded) ve HMAC-SHA256 ile mühürlenir;
  böylece son durum güncellemeleri kapasite sınırında veritabanını asla büyütmez ve
  diskte düz metin iş kimlikleri, sahipler, bağlama noktaları veya özetler (hash) yer
  almaz.
- **Sınırlı kapasite (`StorageJournalFullError`)**: `maxEntries` varsayılan olarak
  yaşam boyu `1024` kimliktir (kapatılmış ve geri alınmış kayıtlar dahil).
  `store.capacity()`, `{ limit, used, remaining, maxDatabaseBytes,
  settlementReserveBytes, quotaBytes }` değerlerini raporlar — `maxEntries = 1024` iken
  `maxDatabaseBytes` `8.25 MiB` (`(maxEntries + 32) * 8192`), `settlementReserveBytes`
  `17.5 MiB` (`2 * maxDatabaseBytes + 1 MiB`) ve `quotaBytes` `25.75 MiB` olur. Kimlik
  bütçesinin veya dosya sistemi kotasının tükenmesi `StorageJournalFullError`
  (`code: 'STORAGE_JOURNAL_FULL'`, `reason: 'limit' | 'storage'`) hatasını fırlatır.
- **Yürütme, geri çekilme ve çitli (fenced) kurtarma**: `store.approve(approval)`
  çağrısını yalnızca daha önce görülmemiş yetkili bir işlem için yapın, döndürülen
  `StorageJobKey` değerini kalıcı olarak saklayın ve `jobs.run(key.id)` çalıştırın.
  `run(id)` `observedSettlement: true` kullanır, yürütme öncesinde mevcut sahibi, kalıcı
  iş sürümünü, geri çekilme kanıtını ve depolama topolojisini doğrular ve belirsiz
  herhangi bir sonuçta `{ state: 'reconcile', batch }` döndürür. Yeniden başlatma
  sonrasında günlüğü `create: true` olmadan yeniden açın,
  `store.matchesApproval(reconstructed, savedKey)` doğrulamasını yapın ve
  `jobs.reconcile(savedKey.id)` çağrısı yapın — `reconcile` asla yeni iş rezerve
  etmez, göndermez veya yürütmez ve asla `approve()` çağırmaz.
  - **`StorageApproval.evidence` ve salt okunur yükümlülük/talep sorgusu**: onayları
    `'storage-job/2'` şemasına bağlamak için isteğe bağlı
    `evidence: { proofSha256, review }` (her ikisi de küçük harf 64 karakterli hex
    SHA-256) ekleyin (`+192` ayrılmış yuva baytı, `matchesApproval` içinde birebir
    gereklidir; eski onaylar `'storage-job/1'` olarak kalır). Düzenleme, talep etme,
    gönderme veya kapatma yapmadan çözümlenmemiş kanıtlı bir `StorageObligation`
    yükümlülüğünü (süresi dolmuş ancak bekleyen rezervasyonlar dahil) incelemek için
    `store.readObligation(id, authority)` (`authority`: `storageStatus` +
    `observeStorage`) ve sahip bileti kapattıktan sonra bile yerel bir
    `{ deadlineMs, dispatched }` anlık görüntüsü almak için `store.readClaim(key,
    approval)` kullanın (süre dolumu hiçbir zaman bir talebi silmez ve her iki değer de
    uygulama kesinleştirmesini kanıtlamaz).
  - **`store.declineReady(options: StorageDeclineOptions)`**: talep edilmemiş bir
    `'ready'` kaydını atomik olarak `'withdrawn'` (`StorageJobEntry['state']`) durumuna
    geçirir, `settleStorage({ outcome: 'declined-ready', key, proof, snapshot, submitted, ticket? })`
    gönderir ve yalnızca denetleyicinin uygulama makbuzu olmadan `revision + 1` noktasında
    `declined` kaydı yaptığını doğruladıktan sonra `true` döndürür
    (`StorageJobJournal.withdrawalDigest?` kanıt özetini sağlar). Eksik bir onay bildirimi
    yükümlülüğü açık tutar.
  - **`store.recoverCommitted(options: StorageRecoveryOptions)`**: beklenmeyen bir
    sahip kaybının ardından kesinlikle daha yeni bir `successor` yürütme izni (daha
    yüksek dönem ve aynı kök ilke özeti) altında kanıtlanmış olarak kesinleştirilmiş,
    süresi dolmuş, gönderilmiş ve sürümlendirilmiş bir iş için acil durum tek denemelik
    kapatma işlemidir. Bir `StorageRecovery` (`outcome: 'committed'`, `successor`,
    64 karakterli hex `fenceDigest`) döndüren `readFence(key)`, `successor` altında
    bilet süresinin dolmasından sonra iki taze gözlem ve değişmemiş depolama topolojisi
    gerektirir ve deftere kalıcı bir `minimumEpoch` tabanı kaydeder.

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

## Tutulan altyapı bağlamaları {#retained-infrastructure-bindings}

Bir yığını eski ana bilgisayar sahipliğindeki altyapıdan (`postgres`, `minio`,
`nominatim`) taşırken `OmnitronRetainedBindings` (`omnitron retained-bindings`), yerel
Unix soketi üzerinden çift taraflı Ed25519 + X25519 ECDH-ES/A256GCM mühürlemesi
kullanan açık bir emanetçi (custodian) protokolü olarak çalışır:

| Komut | Etki |
| ------- | ------ |
| `omnitron retained-bindings identity` | Çift taraflı mühürleme için emanetçi açık anahtar kimliğini yazdırır |
| `omnitron retained-bindings approve <ticket> --expect <sha> --declaration <file> [--comparison <file>] [--options <file>]` | İncelenmiş bir eski bağlama biletini birebir bildirim özetine karşı onaylar |
| `omnitron retained-bindings apply <id> --expect <sha> (--source-approval <file> \| --capsule <file>) --out <new-file>` | Onaylanmış bir bağlama kapsülünü mühürler veya yeni bir çıktı dosyasına uygular |
| `omnitron retained-bindings revoke <id> --expect <sha>` | Daha önce onaylanmış bir bağlama biletini iptal eder |

## CLI yüzeyi {#cli-surface}

| Komut | Etki |
| ------- | ------ |
| `omnitron infra up` | Tüm altyapıyı sağlar |
| `omnitron infra down` | Sahip olunan bağımsız konteynerleri gözlemlenen Docker kimliklerine göre durdurur ve kaldırır. Birimleri (volumes) korunur. Eski `--volumes` bayrağı hata döndürür. |
| `omnitron infra status [--stack <project>/<stack>]` (`ps`) | Yerel ana bilgisayar envanteri veya seçilen yığının gözlemlenen konteynerleri ve kurulumu |
| `omnitron infra logs [service] [-f] [-n N]` | Konteyner günlüklerini canlı izler |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Yerel yığının PostgreSQL kabuğunu açar veya tek seferlik SQL çalıştırır. Komut, istemci çıkış durumunu döndürür. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Yerel yığının Redis kabuğunu açar veya seçilen veritabanında bir Redis komutu yürütür. |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | Kayıtlı bir yığın için migrasyonları gözden geçirir, yürütür veya inceler (`--release --ledger` ile hazırlanmış yerel sürüm migrasyonları dahil) ya da bağımsız çalışma alanı migrasyon betiklerini bağımlılık sırasına göre çalıştırır. Bkz. [Veritabanı migrasyonları](./migrations.md#preview-and-diagnosis). |
| `omnitron infra reset --yes` | Sahip olunan bağımsız konteynerleri yeniden oluşturur ve mevcut birimlerini yeniden kullanır. |

Tek bir ana bilgisayarda birden fazla yığın aynı servise sahip olduğunda, sahip olan yığını açıkça seçin. CLI, proje ve yığın etiketlerini eşleştirir ve incelenen konteyneri kimliğine (ID) göre açar. Kapsam dahilindeki bir uygulama veritabanının eksik olması komutun hatayla sonlanmasına neden olur. Uzak bir yığın için ilgili düğümde bir terminal açın ve komutu orada çalıştırın.

```bash
omnitron infra psql payments --stack sample/dev -c 'SELECT current_database()'
omnitron infra redis-cli --stack sample/dev --db 3 XLEN orders
```

→ Tam başvuru: [CLI / Altyapı](./cli.md#infrastructure).

## Hata modları {#failure-modes}

| Belirti | Neden | Çözüm |
| ------- | ----- | --- |
| Uygulama "waiting for infrastructure" durumunda takılı kalıyor | Kritik servis sağlıksız veya zaman aşımına uğruyor | Kontrol için `omnitron infra status` çalıştırın; `startupTimeout` değerini artırın |
| `omnitron infra up` port çakışması bildiriyor | İki yığın aynı port için yarışıyor | Yığın ayarlarında `portOffsets` kullanın |
| Uzlaştırıcı (reconciler) sürekli bir konteyneri yeniden oluşturuyor | İmaj değişmiş ancak önbellek bayat | `docker pull` veya `omnitron infra reset` çalıştırın |
| Uygulamada hayalet ortam değişkenleri (phantom env vars) | Eski servis bildirimi temizlenmemiş | Hayalet temizleyici (phantom janitor) otomatik olarak halleder; saklama penceresinden sonra yeniden çalıştırın |
| Sağlık kontrolü geçiyor ancak uygulama bağlanamıyor | Ağ güvenlik duvarı / Docker ağı uyumsuzluğu | Konteynerin doğru ağda olduğunu doğrulayın; `omnitron infra logs <service>` çıktısını kontrol edin |

## Anti-kalıplar {#anti-patterns}

- **Uygulama kodunda `DATABASE_URL` değerini sabit kodlamak.** Bu alt sistemin
  bütün amacı bu değeri enjekte etmektir. `process.env.DATABASE_URL` üzerinden okuyun.
- **Temel servislerde `critical: true` ayarını atlamak.** Bu ayar olmadan
  uygulama veritabanı hazır olmadan başlar ve sert bir şekilde çöker.
  Varsayılan değer `true`'dur; öyle bırakın.
- **Geliştirme ve hazırlık (staging) ortamları arasında DB ofsetleri olmadan tek bir `redis` örneği
  paylaşmak.** Anahtar alanları (keyspaces) çakışır. `portOffsets` ve
  `redisDbOffset` kullanın.
- **Bir veritabanını temizlemek için konteyner sıfırlama (reset) kullanmak.** Sıfırlama, adlandırılmış birimleri (named volumes) korur. İçeriğini değiştirmek için veritabanının kendi gözden geçirilmiş bakım prosedürünü kullanın.
- **Sırları (secrets) ortam şablonlarına değişmez değerler olarak gömmek.**
  `${secret:X}` şablonunu kullanın; arka plan servisi (daemon) enjeksiyon zamanında şifreyi çözer.
- **Çözümleyiciyi (resolver) atlayıp Docker compose dosyasını elle yazmak.**
  `omnitron.config.ts` dosyasından sapmalar uzlaştırıcının sürekli çakışmasına (thrashing) yol açar.

## Sağlama öncesi hazırlık durumu {#readiness-before-provisioning}

Bir ortamı başlatmadan önce `omnitron stack diagnose <project> <stack>` komutunu
veya **Stacks → Diagnose** seçeneğini kullanın. Bu bir gözlem işlemidir, uygulama
kancalarının (hooks) deneme (dry-run) yürütmesi değildir. Port rezerve etmeden veya
yeni bir sahip kaydetmeden, sağlama (provisioning) ile aynı çözümleyiciyi kullanarak
yerel altyapı planını çözümler.

Otomatik olarak çıkarılan veritabanı ve paket (bucket) gereksinimleri, açık port
veya kimlik bilgisi geçersiz kılmalarına rağmen korunur. Aynı konteyner için çakışan
bildirimler, ilk uygulamanın belirtimini sessizce seçmek yerine planı reddeder.
Geçersiz bir servis ön ayarı, farklı bir eski plana geri dönmek yerine çözümleme
hatası verir. Kapsam için [Console hazırlık raporları](./console.md#stacks) ve
otomasyon için [CLI çıkış kodları](./cli.md#stack-management) bölümlerine bakın.

## Ayrıca bakınız {#see-also}

- [Yapılandırma](./configuration.md) — `infrastructure: { ... }` bölümünün bulunduğu yer
- [CLI](./cli.md#infrastructure) — `omnitron infra ...`
- [Servis başvurusu](./services-reference.md) — `OmnitronInfra` metotları
- [Mimari](./architecture.md#infrastructure-subsystem) — bu yapının oturduğu yer
