---
sidebar_position: 8
id: "tr/omnitron/infrastructure"
slug: "/tr/docs/omnitron/infrastructure"
title: "Altyapı"
description: "Postgres / Redis / S3 / özel konteynerlerin bildirimsel olarak sağlanması."
locale: "tr"
canonicalId: "omnitron/infrastructure"
canonicalSha256: "fec84a35bf44ed9e"
---

# Altyapı {#infrastructure}

Omnitron, altyapıyı **uygulamalarınızın bildirimsel bağımlılıkları** olarak ele alır. Bir uygulama neye ihtiyacı olduğunu bildirir (bir Postgres veritabanı, bir Redis örneği, özel bir blokzincir daemon'ı veya başka herhangi bir şey). Sahip olan stack eksik servisleri sağlar, bağlantı parametrelerini çözümler ve bunları uygulama başlangıcında enjekte eder. Bir node tahsisi veya harici olarak yönetilen bir stack ise bu servislerin yeni bir kopyasını sağlamadan açık bağlantı ayarlarını kullanır.

Yerleşimleri ve bağlamaları incelemek için [topoloji çalışma alanını](./topology.md) kullanın. Node'lar arası onarım, kaynak farkındalıklı yerleşim ve veri kurtarma [kontrol düzlemi tasarımını](./resilient-control-plane.md) izler; tek başına bir konteyner sağlamak bu garantileri uygulamaya koymaz.

`apps/omnitron/src/infrastructure/` dizini referans alınarak doğrulanmıştır:

:::filetree{title="infrastructure/"}
- `infrastructure.service.ts` — orkestratör servisi
- `service-resolver.ts` — her stack için doğru sağlayıcıyı seçer
- `container-runtime.ts` — Docker sağlayıcısı
- `stack-infra-manager.ts` — stack başına yaşam döngüsü
- `server-registry.ts` — bare-metal bağlantı kayıt defteri
- `config-normalizer.ts` — şema doğrulaması
- `host-ingress.service.ts` — paylaşılan host ingress yaşam döngüsü
- `host-ingress-config.ts` — host ağ geçidi yapılandırması
- `infrastructure-gate.ts` — hazırlık bariyeri (bağımlılıklar sağlıklı olana kadar uygulama başlangıcını engeller)
- `phantom-endpoint-janitor.ts` — geçersiz çözümlemeleri temizler
- `presets/` — yerleşik preset'ler (postgres, redis, minio, openresty, tor)
- `runtime/` — sağlayıcı çalışma zamanı sözleşmeleri
- `types.ts` — genel tipler
:::

## İki bildirim katmanı {#two-layers-of-declaration}

| Katman | Ne bildirirsiniz | Nerede |
| ----- | ---------------- | ----- |
| **Ekosistem** | Projenin tamamı için hangi servislerin mevcut olduğu | `omnitron.config.ts` → `infrastructure: { ... }` |
| **Uygulama** | Bu belirli uygulamanın neye ihtiyaç duyduğu | `config/default.json` → `omnitron: { ... }` |

Ekosistem katmanı "5432 portunda şu veritabanlarıyla Postgres çalıştırıyoruz" der; uygulama katmanı ise "şu ortam değişkenleriyle `main` veritabanına erişime ihtiyacım var" der. Çözümleyici ikisini birbirine bağlar.

## Altyapı sahipliği {#infrastructure-ownership}

Bağımlılık keşfi bir uygulamanın neye ihtiyaç duyduğunu yanıtlar. Her node'a bu bağımlılığı sağlama veya migrasyonlarını çalıştırma izni vermez. Bir stack'in `infrastructureOwnership` alanı bu sorumluluğu bildirir:

| Mod | Sorumluluk |
| --- | --- |
| `stack` (varsayılan) | Stack keşfedilen gereksinimleri altyapı bildirimleriyle birleştirir, servisleri sağlar ve migrasyonlarının sahipliğini üstlenir |
| `controller` | Oluşturulan bir yerel node tahsisi, uygulamaları controller tarafından sağlanan bağlantı ayarlarını kullanarak başlatır; `managedOrigin` alanı kaynak projeyi/stack'i tanımlar |
| `external` | Stack uygulamaları açıkça yapılandırılmış mevcut servislere karşı başlatır; sağlama ve migrasyonların sahipliği harici bir operatöre aittir |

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

Controller, kaynak stack'in altyapısından sorumlu olmaya devam eder. Node tahsisinin yeniden başlatılması, uygulama gereksinimlerini yeni `sample/deployed` konteynerleri olarak yeniden yorumlamamalı, varsayılan veritabanı/Redis uç noktalarını ikame etmemeli veya migrasyonları yeniden çalıştırmamalıdır. Oluşturulan tahsis, çözümlenmiş uygulama yapılandırmasını ve açık kaynak bağlamasını korur. Bu durum Omnitron'un sağlama ve migrasyon aşamalarını yönetir; uygulamanın kendi sahip olduğu başlangıç kancaları (startup hooks) ise yine uygulamanın kendi yapılandırmasını izler ve aynı sahiplik politikasına uymalıdır.

Sahipliği olmayan (non-owning) modlar yalnızca yerel uygulama tahsisleri için geçerlidir; controller'ın uzak/küme (remote/cluster) stack'i için geçerli değildir. Stack düzeyindeki altyapı bildirimlerini ve `serviceOverrides` ayarlarını reddeder, diğer stack'lere ait ekosistem varsayılanlarını yok sayarlar; uygulama bağlantılarını açıkça sağlayın. Sahip olan bir stack, yalnızca bazı bağımlılıklar harici olduğunda servis bazında harici geçersiz kılmaları yine kullanabilir. Sahiplik tanılamaları bu durumları kullanılamayan bir Docker daemon'ından ayırt eder. Uç nokta erişilebilirliği, kimlik bilgileri ve şema uygun kontrollerle doğrulanana kadar harici hazırlık durumu **bilinmiyor** olarak kalır; sağlama adımını atlamak bir veritabanının hazır olduğunun kanıtı değildir.

Bir stack sahipliği olmayan duruma geçtiğinde, sahiplik yenilemesi artık geçersiz olan süreç içi izleyicileri serbest bırakabilir. Konteynerleri durdurmaz veya kaldırmaz, birimleri (volumes) değiştirmez ya da migrasyonları çalıştırmaz. `managedOrigin` içeren ancak açık bir sahiplik modu bulunmayan eski bir tahsis, taşınana kadar güvenli kapanma (fail closed) modunda başarısız olur. Bağlanmamış daha eski bir oluşturulmuş yapılandırma yalnızca adından tanımlanamaz; denetlenmiş bir kaynak bağlamasına ve uyumlu bir çalışma zamanına ihtiyaç duyar. Yeni oluşturucu, çalışmakta olan node'ları geriye dönük olarak düzeltmez.

`--keep-infrastructure` ile yapılan bir bakım durdurması da kalıcı bir koruma politikasını saklar. Gözden geçirilmiş koruma başlatması (preservation start), yeniden sağlama yapmadan veya kurulum ve migrasyonları tekrar çalıştırmadan mevcut yerel (native) kaynakları yeniden kontrol eder. Düz başlatmalar ve otomatik başlatma bu politikayı atlayamaz. Korunan sürümü devam ettirirken [koruma başlatması incelemesini](./cli.md#restart-with-preserved-infrastructure) izleyin; yalnızca bu değişiklikler kasıtlı olduğunda ayrı olarak gözden geçirilmiş mutabakatı (reconciliation) seçin.

## Hazırlık durumu zorunlu servis kurulumunu da içerir {#readiness-includes-required-service-setup}

Çalışan bir konteyner, başarılı bir yerel sağlık yoklaması (native health probe) ve tamamlanmış bir servis kurulumu birbirinden ayrı olgulardır. Omnitron her üçünü de saklar. `postProvision` içeren bir preset, altyapı hazır hale gelmeden önce başarıyla tamamlanmalıdır. PostgreSQL veritabanı oluşturma ile zorunlu eklentiler ve anonim erişimi devre dışı bırakılmış MinIO bucket oluşturma işlemleri zorunlu kurulum adımlarıdır. Kısmi başarı stack'in hazır olduğunu bildirmesine izin vermez; tanılama çıktısı başarısız olan bildirimi tanımlar.

Kurulum durumunu ve nedenini görmek için `omnitron infra status --stack <project>/<stack>` veya `omnitron stack status <project> <stack>` komutunu kullanın. Console, aynı kanıtları Containers ve stack altyapısı bölümlerinde gösterir. Docker sağlık sütunu yerel yoklama sonucu olarak kalır; başarısız bir kurulumun yanında `healthy` yazabilir. `pending` kurulumun henüz tamamlanmadığını belirtir, `ready` gözlemlenen konteyner nesli için tamamlandığını onaylar ve `failed` başarısızlık nedenini içerir. Eksik bir kurulum gözlemi **doğrulanmamış** durumdadır; daha eski bir daemon veya yalnızca yerel bir listeleme kurulumun başarılı olduğunu kanıtlayamaz. Yerel daemon kullanılamadığında, kapsamı belirtilmemiş `infra status` komutu yalnızca yerel verileri etiketler.

`--stack` olmadan envanter bu makineyi kapsar. `--stack example/dev` ile controller genel projeyi ve stack'i çözümler, ardından kayıtlı sahiplik etiketlerine göre yerel konteynerleri seçer. Uzak veya küme stack'i için yanıt kendi node'larından gelir. Sıfır servis bildiren bir node, envanterini hiç bildirmeyen bir node'dan ayrı olarak tanımlanır. Eksik node bazlı kapsama sıfır olmayan bir çıkış kodu döndürür ve yanıt veren node'ların satırlarını korur. Controller istenen stack'i çözümleyemezse, komut hatayı bildirir.

Başarısız olan kurulum, yerel sağlık durumu izin verdiği sürece sınırlı geri çekilme (bounded backoff) ile yeniden denenir. Bu işlem aksi halde sağlıklı olan bir konteyneri yeniden başlatmaz. Yeni konteyner kimliği, yeniden başlatma zamanı veya değişen kurulum bildirimleri önceki onayı geçersiz kılar. Backend devri (handoff) gözlemleri korur; yerel yoklama başarısız olmuş bir kurulumu silemez. Daha eski bir backend, geri alma (rollback) sonrasında bu yeni kurulum tanılamalarını zorunlu kılmaz.

Özel preset kancaları idempotent olmalı ve zorunlu herhangi bir adım başarısız olduğunda hata fırlatmalıdır. PostgreSQL eklentileri seçilen imajda mevcut olmalıdır. MinIO kurulum yeniden denemeleri, daha eski bir yapılandırma tarafından oluşturulmuş bir bucket için bile `anonymous=none` ayarını geri yükler. Kurulum hataları Titan tanılamalarını kullanır ve metni sınırlandırmadan önce bilinen servis kimlik bilgilerini maskeler. Altyapı hazırlık sonucu; uygulama şeması migrasyonlarını, harici servisleri veya uçtan uca uygulama sağlığını doğrulamaz; bunlar için ayrı kontroller vardır.

`node test/runtime/preset-readiness.mjs dist` yerel regresyon kontrolü (derlemeden sonra `apps/omnitron` dizininden çalıştırılır) önbelleğe alınmış PostgreSQL ve MinIO preset imajlarını gerektirir. Yalnızca ağı veya yayınlanmış portu olmayan, CPU/bellek sınırlandırılmış ve bellek destekli verilere sahip özel konteynerler oluşturur ve ardından tam olarak bu konteynerleri kaldırır.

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

- **Preset kısayolu** — `{ preset: 'postgres', config?: {...} }`. Preset kayıt defteri bunu tam bir `IServiceRequirement` yapısına genişletir.
- **Tam gereksinim** — özel servisler için doğrudan `IServiceRequirement` nesnesi.

### Yerleşik preset'ler {#built-in-presets}

| Preset | Tür | Varsayılan portlar | Notlar |
| ------ | --- | ------------------ | ------ |
| `postgres` | veritabanı | `5432` | Yapılandırılabilir eklentiler, veritabanları, sürüm |
| `redis` | önbellek | `6379` | Yapılandırılabilir maxmemory politikası |
| `minio` | depolama | `9000` (API), `9001` (konsol) | Bucket'lar, kota, genel/özel |
| `openresty` | ağ geçidi | `8080` | `configDir` bağlar, anlık yeniden yüklenebilir Lua |
| `tor` | daemon | yapılandırılabilir | Gizli servis desteği |

Preset'ler sürümlendirilir: omnitron sürümünü yükseltmek preset varsayılanlarını değiştirebilir, ancak her proje kendi ekosistem yapılandırmasını sabitler.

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

Geriye dönük uyumluluk için hâlâ çalışır, ancak bundan sonrası için birleşik `services: { ... }` eşlemesi kanonik biçimdir.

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

Çözümleyici bunu ekosistem düzeyindeki bildirimle birleştirir ve uygulama başına ortam değişkeni (env) enjeksiyonunu üretir.

### Kısayol boolean'ları {#shorthand-booleans}

| Bildirim | Etki |
| ----------- | ------ |
| `"database": true` | Paylaşılan Postgres içinde bu uygulama için otomatik olarak bir veritabanı oluşturur; `DATABASE_URL` enjekte eder |
| `"database": { "dialect": "mysql" }` | Lehçe (dialect) ipucu (preset mimarisi alternatifleri destekler; bugün yalnızca `postgres` yerleşik olarak sunulmaktadır) |
| `"redis": true` | Paylaşılan Redis konteynerinde otomatik olarak bir Redis DB indeksi atar; `REDIS_URL` enjekte eder |
| `"s3": true` | Paylaşılan MinIO üzerinde varsayılan bucket (`image` / `docker.image` ile sabitlenmediği sürece birlikte gelen MinIO Dockerfile'ından derlenir) |
| `"s3": { "bucket": "X", "quota": "10gb" }` | Kotalı adlandırılmış bucket |

`database.dedicated` ve `redis.dedicated` alanları gelecekteki uyumluluk için TypeScript arayüzünde mevcuttur ancak çözümleyici tarafından **okunmaz** — bir stack içindeki her uygulama tek bir PostgreSQL konteynerini (ayrı veritabanları) ve tek bir Redis konteynerini (ayrı DB indeksleri) paylaşır. Bir uygulama izole edilmiş bir sunucu gerektirdiğinde ayrı bir stack veya açık bir `serviceOverrides.external` host'u kullanın.

### Özel altyapı {#custom-infrastructure}

Preset'lerin ötesinde altyapıya ihtiyaç duyan uygulamalar için `infrastructure: { <name>: {...} }` altında tam bir `IServiceRequirement` bildirin.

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
| -------- | ----------- |
| `${host}` | Sağlayıcı tarafından çözümlenen ana bilgisayar adı / IP |
| `${port:<name>}` | Adlandırılmış port için çözümlenen port |
| `${secret:<name>}` | Çalışma zamanında şifresi çözülmüş gizli anahtar (secret) değeri |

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

Uygulama başlangıçta birebir `SEARCH_URL=http://localhost:9200` ve `SEARCH_API_KEY=<decrypted value>` değerlerini alır.

### Ağ modları {#network-modes}

`networkMode`, tek bir bildirimin ortama göre farklı şekillerde sağlanmasına olanak tanır:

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

`networkMode` değerini stack düzeyinde veya ortam değişkeni aracılığıyla ayarlayın; çözümleyici eşleşen varyantı seçer. Bir stack geçersiz kılması (override), halihazırda varsayılan bir `networkMode` bildiren bir serviste `networkMode` değerini değiştirdiğinde, etkin sağlayıcı (`docker` veya `bareMetal`) için bildirilmiş bir varyant gereklidir ve temel blokta bulunan her komut veya şablon alanı (Docker için `command`/`entrypoint`; bare-metal için `unitTemplate`/`configTemplate`/`installCommand`), orijinal ağın komutunu sessizce devralmak yerine varyant veya geçersiz kılma tarafından açıkça sağlanmalıdır.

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

**Altyapı kapısı** (`infrastructure-gate.ts`), `critical: true` olan her servis sağlıklı olana kadar uygulama başlangıcını engeller. Kritik olmayan servisler en iyi çaba (best-effort) esasına göre çalışır.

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

- `external: { host, ports, secrets?: Record<string, string | SecretRef> }` — sağlamayı devre dışı bırakır, mevcut bir sunucuyu işaret eder.
- `docker: { ... }` — Docker yapılandırmasını geçersiz kılar.
- `bareMetal: { ... }` — bare-metal yapılandırmasını geçersiz kılar.
- `startupTimeout?: number` — başlangıç hazırlık zaman aşımını (ms) geçersiz kılar.
- `critical?: true` — isteğe bağlı bir servisi bu yığın için zorunlu duruma yükseltir; uygulama kapsamlı bir geçersiz kılma (`app/service`), paylaşılan bir `critical: true` ayarını gevşetemez.
- `internalProbeAuth?: 'basic' | 'digest'` — `/run/probe/health.netrc` konumuna bağlanan özel, salt okunur bir `probe-netrc` birimiyle (`boundedProbe: true`, `requireResult: true`, `resultProfile: 'strict-v1'`, satır içi `jsonrpc.auth` olmadan) [sınırlı JSON-RPC sağlık yoklamalarını](#bounded-jsonrpc-probes) zorunlu kılar. Uygulama kapsamlı geçersiz kılmalar, paylaşılan bir `internalProbeAuth` ayarını değiştiremez.
- `disabled: true` — bu yığın için bu servisi tamamen atlar.

Geçersiz kılmalar, `<appName>/<serviceName>` anahtarları kullanılarak uygulama kapsamlı da olabilir:

```typescript
serviceOverrides: {
  // Only the analytics app's search uses a custom image:
  'analytics/search': { docker: { image: 'opensearch:2.x' } },
}
```

## Docker sağlayıcısı {#docker-provider}

`dev` / `test` yığınları için varsayılan sağlayıcı Docker'dır. Sağlayıcı:

1. İmajı çeker (yerelde yoksa).
2. Eksikse konteyner ağını oluşturur.
3. Konteyneri bildirilen portlar / birimler / ortam değişkenleri (`env`) ile başlatır.
4. Sağlıklı duruma gelene (veya `startupTimeout` dolana) kadar Docker'ın sağlık kontrolünü yoklar.
5. `ContainerState` bilgisini çözümleyiciye bildirir.

Konteyner yaşam döngüsü uzlaştırılır — sağlayıcı, bildirilen servislerin çalışan konteynerlerle eşleştiğini periyodik olarak doğrular. Sapma gösteren konteynerler yeniden başlatılır; sahipsiz kalanlar kaldırılır.

### `IDockerServiceConfig` {#idockerserviceconfig}

```typescript
interface IDockerNetworkConfig {
  name:      string;
  driver?:   string;
  subnet?:   string;
  gateway?:  string;
  internal?: true;     // stack-local isolated rootless bridge `omni-internal-<sha256>`
}

interface IDockerServiceConfig {
  image?:        string;                              // required unless `build` given
  build?:        { context: string; dockerfile?: string; args?: Record<string,string>; tag?: string };
  portMappings?: Record<string, number>;              // host-port overrides, keyed by port name
  publishPorts?: readonly string[];                   // explicit distinct named ports published on loopback (for internal networks)
  bindHost?:     string;                              // default '127.0.0.1'
  environment?:  Record<string, string>;              // env for the SERVICE container
  volumes?:      Record<string, string | IVolumeMount>; // name → mount path | full spec
  command?:      string[];
  entrypoint?:   string[];
  user?:         string;
  healthCheck?:  ContainerHealthCheck;
  resources?:    ResourceLimits;
  restart?:      string;                              // default 'unless-stopped' ('no' required/default for internal groups)
  shmSize?:      string;
  network?:      string | IDockerNetworkConfig;
  extraHosts?:   string[];                            // e.g. 'host.docker.internal:host-gateway' (forbidden on internal groups)
  labels?:       Record<string, string>;
  variants?:     Record<string, Partial<IDockerServiceConfig>>;   // for networkMode
}
```

`volumes` alanının bir dizi değil bir **eşleme** (`name → path | spec`) olduğuna ve konteyner ortam değişkenlerinin `env` değil `environment` olarak adlandırıldığına dikkat edin. `privileged` / `capabilities` alanı yoktur.

#### Yalıtılmış dahili servis grupları {#isolated-internal-service-groups}

`docker.network: { name: '<group>', internal: true }` ayarı, bir servisi sahiplik etiketlerine (`omnitron.network-group`, `omnitron.network-id`) sahip `omni-internal-<sha256([project, stack, group])>` adlı yığına özel yalıtılmış bir Docker köprüsüne dahil eder. Sıradan ağların ve kısaltılmış Docker ağ kimliklerinin dahili bir gruba katılması reddedilir. Dahili servisler sıkı güvenlik sertleştirmeleri uygular:

- **Gözetimsiz yeniden başlatma veya yetki yükseltme yok:** `restart` varsayılan olarak `'no'` değerini alır ve bunu zorunlu kılar (korunan exit-255 gözetimsiz yeniden başlatma da devre dışıdır); `critical` değeri `false` olamaz; `extraHosts`, `docker.sock` bağlamaları, ana makine ad alanları ve yetki yükseltmeleri yasaktır; yayımlanan dinleyiciler yalnızca loopback (`127.0.0.1`) ile sınırlıdır.
- **Açık port yayımlama (`publishPorts`):** loopback dinleyicilerini boş olmayan, birbirinden farklı adlandırılmış portlardan oluşan bir listeyle sınırlar. Uygulama ortam şablonları `${port:<name>}` yalnızca yayımlanan portlara başvurabilir, konteyner sağlık kontrolleri dahili konteyner portlarını kullanmaya devam eder ve uygulama kapsamlı geçersiz kılmalar paylaşılan bir `publishPorts` listesini çıkaramaz veya genişletemez.
- **Rootless özel birim sabitleme:** yeni adlandırılmış birimler yalnızca yerel bir rootless Docker motoru üzerinde (`name=rootless`) boş `_data` dizinlerinden tahsis edilir; `omnitron.volume-owner`, yeni bir UUIDv4 `omnitron.volume-creation` ve yalnızca doğrulanmış öncül yeniden oluşturmalar arasında ileriye taşınan bir SHA-256 `omnitron.internal-volumes` makbuzu kaydeder.
- **Worker gözlemi:** denetleyici `managedServiceGroups` bilgisini düğüm tahsislerine yayar, başlatmadan önce konteyner, süreç ve uç nokta kimliklerini sabitler, söz konusu uygulamadaki denetlenen süreçleri `critical: true` olarak zorlar ve `RUNTIME_CONTEXT.observeInternalGroup(group)` işlevini dışa açar (yalnızca tüm worker'lar ve başlatma sürümleri çevrimiçi olarak doğrulandığında `workersReady: true` döndürür). Bkz. [Orchestrator — dahili servis gözlemi](./orchestrator.md#internal-service-group-observation).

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

Bellek boyutları Docker'ın ikili birimlerini kullanır. Pozitif bir RAM sınırı veya rezervasyonu en az 6 MiB olmalıdır; bir rezervasyon sıfır olmayan bir katı sınırı aşamaz. Rezervasyon katı bir üst sınır değil, esnek bir hedeftir. Sıfır bellek veya CPU değeri o sınırı kaldırır; takas alanını yapılandırmaz. CPU değerleri sonlu, negatif olmayan ve nano CPU cinsinden tam olarak temsil edilebilir olmalıdır. Sıfır paylaşımlı bellek boyutu Docker'ın varsayılanını seçer. Üst düzey `docker.shmSize` mevcut olduğunda `docker.resources.shmSize` değerini geçersiz kılar.

Doğrulama; ağlar, birimler veya konteynerler oluşturulmadan önce çalışır. Oluşturma sonrasında Omnitron, CPU kotası geçersiz kılmaları da dahil olmak üzere gerçek Docker `HostConfig` yapılandırmasını denetler; yalnızca hedeflenen belirtim etiketi, sınırların uygulandığının kanıtı değildir. Aynı gözlem, altyapı uzlaştırma ve devir benimseme süreçlerine de katılır.

**Mevcut dağıtımlar:** önceki sürümler, kaynak bildirimlerini Docker'a iletmeden saklayabiliyordu. Uzlaştırma artık durum bilgisi tutan servisler dahil olmak üzere bu konteynerleri yeniden oluşturulması gereken konteynerler olarak raporlar. Bakım penceresinden önce planı, adlandırılmış birimleri, imaj sabitlemelerini ve gerçek sınırları inceleyin. Bir arka uç devri, uyumsuz altyapıyı sessizce kabul etmek yerine reddetmelidir; yeniden oluşturma gerektiğinde yeni konteyner kimliklerinin oluşması beklenir. Mevcut adlandırılmış birimler yeniden kullanılır, ancak konteyner değiştirme işlemi servisi kesintiye uğratır.

### `IVolumeMount` {#ivolumemount}

```typescript
interface IVolumeMount {
  source:    string;     // host path (bind mount) or named volume
  target:    string;     // path inside the container
  readonly?: boolean;
}
```

Adlandırılmış birimler talep üzerine oluşturulur ve konteyner yeniden başlatmalarında korunur. Bağlama noktaları (bind mounts) ise ana makine yollarını birebir okur.

## Bare-metal sağlayıcısı {#bare-metal-provider}

`prod` yığınları için (veya Docker istemediğiniz herhangi bir yerde) bare-metal sağlama ipuçları bildirin. Bunlar Omnitron'a servisi hedef ana makinede nasıl kuracağını / bulacağını / doğrulayacağını söyler:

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

Burada bir servis keşif katmanı (`consul` / `k8s` sağlayıcısı) yoktur — bare-metal yapılandırması kurulumu ve disk üzerindeki düzeni tanımlar. Canlı harici uç noktalar `serviceOverrides.external` üzerinden bağlanır.

### Ana makine paketlerini izleme {#tracking-host-packages}

Ana makine bağımlılıklarını, bunları tüketen bare-metal varyantının altında bildirin. Örneğin, sistem Tor proxy'si kullanan bir servis, ana makine dağıtımı için kararlı sürümü izleyebilir.

```json
{
  "apt": {
    "latest": ["tor", "tor-geoipdb"],
    "repository": "https://deb.torproject.org/torproject.org"
  }
}
```

İsteğe bağlı HTTPS deposu kendi `<VERSION_CODENAME>/main` ikili kanalını seçer. Bunu düğüm üzerinde kapsamlı bir `Signed-By` anahtarıyla yapılandırın. Depo belirtilmediğinde adayı ana makinenin APT politikası seçer. `Requires=tor@default.service` gibi bir systemd bağımlılığı servisleri sıralar ve paket sürümü kısıtlaması taşımaz.

`omnitron infra inspect <project>/<stack>` yerel dizinleri okur ve kurulu sürümleri, aday sürümleri, paket tutmalarını ve kaynak uyuşmazlıklarını raporlar. Yöneticiler aynı kanıtları Console'da **Stacks → Diagnose → Inspect hosts** altında okuyabilir. Yığın sağlama, sürümleri çözümlemeden önce paket listelerini yetkisiz, özel bir `0700` APT durum dizininde yeniler. Önizleme, yeni geçişli bağımlılıkları listeler. Sağlama adımı seçimi tekrar kontrol eder ve kaldırmaları, sürüm düşürmeleri, diğer kurulu paketlerdeki değişiklikleri veya değişmiş bir bağımlılık kümesini reddeder. Paket bakımcı betikleri servisleri yeniden başlatabilir; bu nedenle canlı bir yükseltmeyi bir bakım penceresinde inceleyin. Paket kontrolleri inceleme ve sağlama sırasında çalışır. Dağıtımlar arasında güncellemelere ihtiyaç duyduğunuzda ana makinede zamanlanmış yama bakımı yapılandırın.

Dağıtım paketleri yerine doğrulanmış arşivler olarak gönderilen bare-metal servisler için `binaryRelease` (`name`, `version`, `executables` ve `url`, `sha256` ile isteğe bağlı `directory` içeren mimari bazlı `archives[arch]`) bildirin. Sağlama adımı arşiv özetini doğrular ve çalıştırılabilir dosyaları ana makinenin Python 3.9+ doğrulayıcısını kullanarak `/opt/omnitron/binaries/<name>/<version>` altına çıkarır.

Docker `tor` ön ayarının ayrı bir paket yaşam döngüsü vardır. Alpine 3.24 giriş noktası, konteynerde zaten kurulu bir paket olduğunda bile başlangıçta Tor'u kararlı daldan çözümler. Çalışan süreçler yeniden başlatılana kadar mevcut ikili dosyalarını korur. Sistem proxy'sini ve onion ağ geçidini bağımsız olarak inceleyin.

## Konteyner durumu {#container-state}

`OmnitronInfra` RPC servisi şunları dışa açar:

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
  internalNetwork?: { group: string; id: string };
  error?:      string;
}

interface InfrastructureState {
  services:        Record<string, ContainerState>;
  ready:           boolean;
  lastReconciled?: string;
}
```

`omnitron infra status` / `omnitron infra ps` bunu yazdırır.

Sağlık durumu, yalnızca konteyner `running` durumundayken güncel bir Docker yoklamasıdır. Durdurulmuş, duraklatılmış veya yeniden başlatılan bir konteyner, yaşam döngüsü durumunu ve `health: none` bilgisini raporlar; Docker'ın önceki çalıştırmadan kaydettiği yoklama, güncel bir karar olarak yeniden kullanılmaz. `startedAt` ve `healthCheck` (`{ completedAt, exitCode }`), `IStackInfraStatus['services'][name]` üzerinde yalnızca konteyner `running` durumundayken, `exitCode` güvenli bir tam sayı olduğunda ve nanosaniye duyarlıklı karşılaştırma `completedAt >= startedAt` koşulunu doğruladığında doldurulur — aynı milisaniye içinde olsa bile önceki bir konteyner örneğinden kalan yoklamalar atılır. `healthCheck`, tamamlanan son yerel yoklama için tanılama meta verisidir (toplu `health` değerinden farklıdır ve daha yeni bir yoklama tamamlanmadığı sürece sorgular arasında tekrarlanabilir). Koruma kabulü ve `doctor` (`infra.health-probe`), güncel yerel yoklamaları zorunlu kılar: mevcut `(containerId, startedAt)` için en son tamamlanan yoklama eksik, bayat (varsayılan olarak 60 saniyeden veya `interval + timeout` süresinden eski) veya başarısız (`exitCode !== 0` ya da `failingStreak > 0`) ise Docker'ın toplu `healthy` dizesi artık yeterli değildir; koruma ön kontrolü, aksi halde sağlıklı ve değişmemiş bir konteyner nesli üzerinde bayat veya başarısız bir yoklama bulunduğunda `probe-pending` raporlar (başlatma sonrası kabulün gözlem süresi içinde beklemesine olanak tanır) ve yoklama kanıtı oluşturulamadığında `probe-unverified` ile engeller. Çıkış hataları, OOM sonlandırmaları ve nedenleri `error` içinde erişilebilir kalır. Aynı okuma CLI, Console (**Not ready**) ve topolojiyi besler.

Yerel bir Docker daemon yeniden başlatmasının ardından, `255` koduyla sonlanmış korunan `always`/`unless-stopped` konteynerler, iki dakika içinde bir kardeş konteyner yeniden başlatıldığında otomatik olarak kurtarılır ve yeniden yüklenen bir checkout ağ geçidi, bağlı ağaçlarını ve Lua baytlarını yeni worker'lara karşı doğrular (eski arka uçları köprülemek için `omnitron stack revalidate --checkout-restart` veya `xec update revalidate` kullanın).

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

### Değişen bildirimlerin uygulanması {#applying-changed-declarations}

Bir projenin yapılandırması yeniden okunduktan sonra, durdurulmuş veya başarısız olmuş
yığınının (stack) başlatılması geçerli altyapı bildirimini yeniden çözümler. Yerel yönetici ve
alıcı düğüm bu planı aynı sağlama (provisioning) yolu üzerinden uygular. Mevcut bir
gözlemci (observer) yeniden kullanılır; ilk bildirimi kalıcı bir önbellek değildir. Halihazırda
çalışmakta olan bir yığını başlatmak idempotent kalır ve yapılandırma değişikliklerini dağıtmaz.

Değişen bir imaj, ortam değişkeni, bağlama (mount), komut veya yerel sağlık kontrolü
normal spesifikasyon uzlaştırmasından geçer. Yalnızca etkilenen konteynerler yeniden oluşturulur;
değişmeyen servisler yerel kimliklerini korur. Adlandırılmış birimler (named volumes) yerinde kalır.
Veritabanı veya bucket kurulumunun değiştirilmesi, konteyner spesifikasyonu değişmemiş olsa bile
önceki hazırlık (readiness) sonucunu geçersiz kılar ve gerekli kurulumun yeniden başarılı olması gerekir.
Konteynerin değiştirilmesi etkilenen serviste kesintiye yol açabilir: değişen bir bildirimi
uygulamadan önce bu kesintiyi planlayın ve veri/şema uyumluluğunu doğrulayın.

Önceki tanım değiştirilmeden önce adayın tamamı çözümlenir.
Önceki sağlık taramaları, yerel uzlaştırma ve uç nokta temizliği önce tamamlanır.
Eşzamanlı sağlama, durdurma, sahiplik yenileme veya arka uç devri (backend handoff), aynı yığın
için çakışan bir işlemi sessizce onaylayamaz. Başarısız olan bir yeniden deneme, tanılama ve
yeniden deneme amacıyla gözlemciyi ve kabul edilen istenen durumu korur. Geçersiz çözümleme
önceki tanımı olduğu gibi bırakır.

Bir bildirimin kaldırılması gözlemcisini serbest bırakır; ilgili konteyneri veya verilerini
**silmez**. Açıkça kaldırma işlemi, yığına ait kaynaklar için hâlâ olağan gözden geçirilmiş
durdurma yolunu gerektirir. Yalnızca izlemeye yönelik sahiplik yenilemesi de ayrı kalır:
korunan bir konteynerin spesifikasyonunu değiştiremez.

Yerel yeniden yapılandırmayı, idempotent yeniden denemeyi ve korunan bir birim işaretçisiyle
gözden geçirilmiş durdurma/başlatmayı test etmek için derlemeden sonra `apps/omnitron` dizininden
`node test/runtime/stack-infrastructure-reconfiguration.mjs dist receipt.json` komutunu
çalıştırın. Test düzeneği önbelleğe alınmış `alpine:3.24` imajından iki izole konteyner
kullanır, hiçbir port yayımlamaz ve doğrulama sonrasında yalnızca kendi konteynerlerini ve
geçici birimini kaldırır.

### Durdurduğunuz bir konteynerin geri gelmesi {#a-container-you-stopped-comes-back}

Operatörlerin ilk karşılaştığı durum budur ve başka bir şeyle karıştırılması
kolaydır. **Bildirilmiş ancak çalışmayan bir servis bir döngü adımı içinde yeniden
başlatılır** — siz durdurduktan en fazla 30 saniye sonra `docker stop` işlemi
geri alınmış gibi görünür. Daemon günlüğe `Service not running — auto-restarting` kaydını yazar.

Altyapıya karşı bir kesintiyi yeniden üretmeye çalışmadan önce şunu bilmekte fayda var:
`docker stop sample-dev-redis` servisi kapalı tutmak yerine yalnızca bir sonraki
uzlaştırma adımına kadar sürer. Konteynerin kendi `RestartCount` değeri `0` olarak
kalır — bunu Docker yapmamıştır — ancak `StartedAt` zamanı güncellenir; bu durumu
bir Docker yeniden başlatma politikasından bu şekilde ayırt edersiniz. Bir servisi kapalı
tutmak için onu `omnitron infra down` üzerinden durdurun (bu, uzlaştırıcının düzelttiği bir
sapma değil, bildirilmiş bir niyettir) veya daemon'ın yönetmediği tek kullanımlık bir konteyner çalıştırın.

### Denemeyi ne zaman bırakır {#when-it-stops-trying}

Başarısız bir yeniden başlatma üstel geri çekilmeye (exponential backoff) girer: 30 saniyeden
başlayıp ikiye katlanarak en fazla 15 dakikaya ulaşır. Çalışmakta olan **sağlıksız** bir
konteynerin kurtarılması aynı gecikmeyi kullanır ve yeni konteynerin sağlıklı duruma
geçmediği başarılı oluşturma işlemleri de dahil olmak üzere her yeniden oluşturma denemesini sayar.
`starting`, bilinmeyen sağlık durumu ve başarılı bir oluşturma çağrısı kurtarma sağlandığı anlamına gelmez.
Zorunlu kurulumda başarısızlık olmaksızın `healthy` olarak gözlemlenen (veya yerel yoklama
bildirmeyen) çalışan bir konteyner bu gecikmeyi sıfırlar. Geri çekilme durumu daemon'ın
tanılama günlüğünde görünür kalır.

Sağlıksız durumdan kurtarma için aşağıdakilerin tümü gereklidir:

- Aynı tam konteyner kimliği ve `StartedAt` değeri için farklı, tamamlanmış ve başarısız
  Docker yoklamaları; önbelleğe alınmış tek bir sonucu yeniden okumak yeni bir başarısızlık olarak sayılmaz.
- Söz konusu sağlıksız örneğin ilk geçerli gözleminden bu yana en az 60 saniye geçmiş
  olması ve bu sürenin sonunda veya sonrasında yeni bir başarısızlık görülmesi.
- 60 saniyeden eski olmayan, gelecek bir tarihe veya mevcut konteyner başlangıcından öncesine
  ait olmayan bir son yoklama. Eksik veya geçersiz yerel kanıt, konteyneri yerinde bırakır
  ve kurtarmanın neden beklediğini günlüğe yazar.
- Süresi dolmuş bir yeniden deneme gecikmesi ve kaldırma işleminden hemen önce yapılan güncel
  bir yerel inceleme. İyileşmiş, yeniden başlatılmış veya değiştirilmiş bir konteyner bu kararı iptal eder.

Docker'ın kendi `restarting` durumu yerel yeniden başlatma politikasına bırakılır. Otomatik
sağlık kurtarma ve olağan sağlama işlemleri konteyner başına aynı değişiklik kilidini (mutation lock)
kullanır ve izleme sahipliği devredilmeden önce her ikisi de tamamlanır. Yalnızca eşleşen
Omnitron tahsis etiketlerine sahip tam yerel kimlik kaldırılabilir. Yoklama komutu çıktısı
`healthCheck` alanının dışında tutulur; üstveri yalnızca tamamlanma zamanını ve çıkış kodunu
içerir, böylece komut çıktısı bu tanılama alanı üzerinden sızamaz.

Arka uç devri (backend handoff), yerel başarısızlık kanıtlarını ve yeniden deneme gecikmelerini
korur. Daha eski bir anlık görüntünün içe aktarılması yeni bir doğrulama penceresi başlatır:
geçmiş yoklama sayıları ayrı başarısızlıkları kanıtlayamaz. Daha eski bir arka uca geri dönülmesi
(rollback) o sürümün kurtarma politikasını geri yükler; daha yeni güvenlik güvencelerini korumaz.

Docker'ın gerçek yoklama zaman damgalarını ve geçen ek süreyi doğrulamak için derlemeden sonra
`apps/omnitron` dizininden `node test/runtime/native-health-recovery.mjs dist` komutunu
çalıştırın. Bu test, önbelleğe alınmış bir `alpine:3.24` imajını 0.25 CPU, 32 MiB bellek
ile ağ, port veya birim olmadan tek bir tek kullanımlık konteynerde çalıştırır. En az 60 saniye
boyunca gerçek başarısızlığı ve kurtarmayı gözlemler, ardından yalnızca kendi konteynerini kaldırır.

## Hayalet uç nokta temizleyicisi {#phantom-endpoint-janitor}

Çöken veya kaldırılan uygulamalar durum deposunda (state store) eski ortam değişkeni
enjeksiyonları bırakır. Hayalet temizleyici (phantom janitor) bunları süpürür:

- Yalnızca kaldırılmış uygulamalar tarafından referans verilen uç noktalar → hayalet olarak işaretlenir.
- Saklama penceresinden daha eski olan hayalet uç noktalar durum deposundan silinir.
- Açıkça talep edilmedikçe alttaki Docker konteynerleri kaldırılmaz (operatör
  verileri saklamak isteyebilir).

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

`:` işaretinden önceki dize şablonlarda kullanılan mantıksal addır;
`{ secret: 'X' }` ise daemon'ın şifrelenmiş gizli veri deposundaki
(`omnitron secret set X ...`) bir anahtara işaret eder. Gizli veriler
**enjeksiyon sırasında** çözümlenir — asla diske yazılmaz.

## Servis başına sağlık kontrolleri {#health-checks-per-service}

Sağlık kontrolü, iç içe geçmiş yoklama bloklarından oluşan bir küme değil,
tek bir ayrıştırılmış (discriminated) `{ type, target }` çiftidir:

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

Dört yoklama türü vardır — `http`, `tcp`, `command` ve `jsonrpc` (JSON-RPC 2.0
daemon'ları ve RPC düğümleri için). Altyapı kapısı (infrastructure gate), bağımlı
uygulamalar için başlatma kapısını ne zaman açacağına bunları kullanarak karar verir.

### Sınırlı JSON-RPC yoklamaları ve özel yoklama hesapları {#bounded-jsonrpc-probes}

JSON-RPC sağlık kontrolleri, `boundedProbe: true` seçeneğini etkinleştirmediğiniz sürece
mevcut `CMD-SHELL` komutunu ve `containerSpecHash` değerini korur (açıkça belirtilmiş bir
`docker.healthCheck` her zaman önceliklidir). `boundedProbe` ayarını değiştirmek, değişmez
Docker sağlık kontrolünü değiştirir ve her iki yönde de gözden geçirilmiş konteyner değişimi
gerektirir (`--infrastructure preserve` spesifikasyon uyuşmazlıklarını reddeder):

- **Bütçelenmiş zaman aşımları ve güvenli `curl` bayrakları:** Dış Docker `timeout >= 2ms`
  değerini gerektirir (varsayılan `'10s'`). Omnitron toplam aktarım süresini Docker zaman
  aşımının %80'i, bağlantı zaman aşımını ise bunun yarısı ve en fazla `2s` olacak şekilde
  bütçeler (min `1ms`; ör. `10s` → `2s` bağlantı, `8s` `--max-time`) ve
  `curl -q -sf --globoff --noproxy '*'` komutunu çalıştırır (`.curlrc`, proxy'ler ve URL
  globbing devre dışı bırakılır). `requireResult` olmadan dış kabuğu
  `exec curl ... --output /dev/null` ile değiştirir.
- **Katı JSON-RPC 2.0 doğrulaması (`requireResult: true`):** Konteyner içinde
  `boundedProbe: true`, `curl` 8.4+ ve `jq` gerektirir. Yanıt boyutunu
  `--max-filesize 65536` (64 KiB) ile sınırlar ve curl çıkış kodunun `0`, HTTP yanıtının `200`
  ve tek bir JSON-RPC 2.0 nesnesi olduğunu (`jsonrpc == "2.0"`, `id == "health"`, `error`
  alanı yok, `has("result")`, `.result != null` — `false` ve `0` geçerlidir — ve sonlu sayılar)
  doğrular. `jq` eksikse yoklama başarısız olur; yoklama çıktısının sızmaması için yanıt
  gövdesi ve ayrıştırma hataları atılır.
- **Katı akış profili (`resultProfile: 'strict-v1'`):** `boundedProbe: true`,
  `requireResult: true`, dış Docker `timeout >= 1s`, POSIX `/bin/sh`, `curl` 8.4+,
  `jq` 1.7+ (`--stream`), GNU coreutils `timeout` (`--foreground` olmadan süreç grubu
  sinyallemesi) ve sonlanan alt süreçleri toplayan bir konteyner init süreci gerektiren
  isteğe bağlı sıkılaştırma modudur. `curl`, Docker zaman aşımının %70'ini alır
  (`--max-filesize 65536`); %80 seviyesindeki bağımsız bir `LC_ALL=C timeout --signal=KILL`
  bekçisi (watchdog) tüm süreç grubunu (takılı kalmış bir `jq` ayrıştırıcısı dahil) sonlandırır
  ve `jq -ne --stream`, `jq` bunları birleştirmeden önce yinelenen üst düzey zarf alanlarını
  (kaçış dizili yazılımlar ve ayrık nesne değerleri dahil), `> 64` iç içe geçme derinliğini
  ve sonlu olmayan/NaN sayıları reddeder. `resultProfile` belirtilmediğinde mevcut
  oluşturulan komutlar bayt bayt korunur.
- **Kasa üzerinden sağlanan yoklama kimlik bilgileri (`probeNetrcFile` / `probeNetrcAuth` / `internalProbeAuth`):**
  Kimlik bilgilerini [`omnitron secret sync-probe-netrc <name> --key <key>`](./cli.md#secrets-encrypted-at-rest)
  ile sağlayın veya döndürün; bu komut `0700` izinli bir dizin içinde
  `$OMNITRON_HOME/probe-netrc/<name>/health.netrc` (`0600`) dosyasını yazar. `docker.volumes`
  içinde **üst dizini** salt okunur olarak bağlayın (`readonly: true`; atomik döndürmeler
  sırasında eski inode'u sabitleyen doğrudan dosya bağlaması asla kullanılmamalıdır), ardından
  `probeNetrcFile: "<mountTarget>/health.netrc"`, `probeNetrcAuth: "basic" | "digest"`,
  `boundedProbe: true` değerlerini ayarlayın ve satır içi `auth` alanını kaldırın. İzole servis
  gruplarında yığın geçersiz kılması olarak `internalProbeAuth: 'basic' | 'digest'` ayarlanması;
  `boundedProbe: true`, `requireResult: true`, `resultProfile: 'strict-v1'` seçeneklerini ve
  `/run/probe/health.netrc` konumuna bağlanan özel salt okunur bir `probe-netrc` birimini
  otomatik olarak zorunlu kılar (konteyner oluşturulduktan sonra özetlere veya makbuzlara kimlik
  bilgisi yazılmadan sabitlenmiş yerel `health.netrc` inode'undan doldurulur; satır içi
  `jsonrpc.auth` yasaktır). Çerez ile kimlik doğrulaması yapan daemon'lar özel bir `command`
  veya `docker.healthCheck` gerektirir.

## API ağ geçidi entegrasyonu {#api-gateway-integration}

`gateway` yapılandırıldığında (ön tanımlı veya özel), Omnitron `configDir` dizininizden ve
otomatik olarak oluşturulan upstream haritalarından (`gateway-render.ts` ve
`presets/gateway-openresty.ts` tarafından işlenen) bir OpenResty yapılandırması somutlaştırır.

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

Bu, uygulama sürecinizin port değiştirebileceği ve operatör tarafından yazılmış nginx
yapılandırmasının değişmeyeceği anlamına gelir — oluşturulan upstream haritası her zaman
geçerli konumu gösterir. Yerel Unix alan adı soketlerine yönlendirme yaparken
`GATEWAY_UPSTREAM_TRANSPORT=unix` ayarlayın; Omnitron koşullu ana bilgisayar TCP güvenlik
duvarı kurallarını yalnızca TCP upstream'leri gerektirdiğinde açar.

## Ana makine sahipli genel ingress {#host-owned-public-ingress}

Çok kiracılı üretim Linux ana makinelerinde `OmnitronInfra`, uygulama yığınlarından ve daemon yeniden başlatmalarından bağımsız olarak tek bir genel OpenResty konteynerine sahip olur. Bu konteyner özel `omnitron.host-ingress.*` etiketleri taşır ve yığın kapatmalarının veya sıradan `infra down` komutlarının onu hiçbir zaman seçmemesi için `omnitron.managed`, proje ve yığın etiketlerini kasıtlı olarak içermez. Durum ve özel değişmez sertifika anlık görüntüleri `~/.omnitron/host-ingress` dizininde tutulur (kısıtlayıcı izinlerle yedekleyin); yayınlama işlemi `@sha256:...` özetiyle sabitlenmiş bir imaja karşı `--pull never` seçeneğini, bir Linux `flock` kilidini ve sınırlandırılmış konteyner limitlerini (`1` worker, `1` CPU, `256 MiB` RAM, `64` PID, `64 MiB` tmpfs) kullanır.

Ana makineyi bir kez yapılandırın (yapılandırmadan sonra ayarlar değişmez; kontrol dinleyicisi yalnızca `127.0.0.1` adresine bağlanır):

```bash
omnitron --json infra ingress configure host.json
```

`host.json`; `image` (`openresty/openresty@sha256:...`), `httpPort`, `httpsPort`, `controlPort`, `certificateRoot` ve `proxyPolicy` (`{ "mode": "cloudflare-only", "trustedCidrs": [...], "allowLoopbackProbes": false }` veya `{ "mode": "direct", "trustedCidrs": [] }`) alanlarını belirtir. Bilinmeyen HTTP ana makineleri ve bilinmeyen TLS SNI istekleri reddedilir.

Uygulamalar rotaları, tam `(project, stack, app)` sahip demetiyle anahtarlanan compare-and-swap nesilleri üzerinden yayınlar (`expectedGeneration: null` yalnızca ilk yayınlamada kullanılır; yukarı akışlar yalnızca doğrudan `127.0.0.1` veya `::1` ile sınırlandırılmıştır; `maxBodyBytes` varsayılan olarak `16 MiB` değerindedir ve `1–128 MiB` sınırlarına tabidir):

| Komut | Etki |
| ----- | ---- |
| `omnitron --json infra ingress status` | Salt okunur durum: `generation`, `observedGeneration`, `applications`, `ownerRevisions`, `recoveryPending` |
| `omnitron --json infra ingress check <manifest>` | Salt okunur kabul kontrolü (sahiplik, ayrılmış portlar, şema, sertifika SAN/anahtar eşleşmesi; `nativeConfigValidated: false` bildirir) |
| `omnitron --json infra ingress validate <manifest>` | `current` bağlantısını değiştirmeden değişmez hazırlama + gerçek `nginx -t` doğrulaması (`nativeConfigValidated: true`, `ownerRevision` döndürür) |
| `omnitron --json infra ingress apply <manifest>` | Atomik sembolik bağlantı yayınlama + loopback nesil onayı (`preparedOwnerRevision` ve ilk eski `takeover` geçişini destekler) |
| `omnitron --json infra ingress remove <manifest>` | Diğer kiracıları koruyarak tek bir `(project, stack, app)` sahibini kaldırır |
| `omnitron --json infra ingress restore <manifest>` | Diğer kiracıları etkilemeden bir sahibi `expectedGeneration` + `expectedOwnerRevision` koruması altında `fromGeneration` nesline geri alır |
| `omnitron --json infra ingress rollback-takeover <manifest>` | İkinci bir kiracı katılmadan önce ilk sıra-1 eski kaynak devrini geri alır |
| `omnitron --json infra ingress recover` | Bir çökme sonrasında kesintiye uğramış bir yayınlama veya devralma günlüğünü tamamlar ya da geri alır |

Bir dağıtım sırasında diğer kiracıları rahatsız etmeden tek bir kiracıyı bakıma almak için alan adlarını, TLS ve `reservedPorts` ayarlarını koruyun ve konumlarını `[{ "path": "/", "deny": 503 }]` ile değiştirin (`503`, `Retry-After: 60`, `Cache-Control: no-store` yanıtı döndürür). Uygulama sahipli bir host-network kaynağından ilk geçiş için, ilk `validate`/`apply` çağrısında bir `takeover` tanımlayıcısı (`containerId`, `containerName`, `expectedLabels` ve sabitlenmiş yaprak DER `certificateSha256` yoklaması) sağlayın; `stack start --infrastructure preserve --dry-run` doğrulanan önceki örneği `retainedIngress` altında izler. Tam bir `stack stop` komutu artık rotaları geri çekildikten sonra özgün projeyi kaldırmayı tamamlayabilir; sonraki hizmet veren nesli, etkin ana makine vekilini ve emekliye ayrılmış önceki kimliği doğrularken eksik bir durdurma sırasında otomatik yeniden oluşturmayı engeller. Bkz. [HOST-INGRESS.md](https://github.com/omnitron-dev/omni/blob/v0.4.51/apps/omnitron/HOST-INGRESS.md).

## Depolama kökleri ve toplu rezervasyonlar {#storage-roots-and-batch-reservations}

Yerel birimleri veya MinIO nesne depolamasını büyüten uzun süreli işler, boş disk alanı için yarışmak yerine denetleyici sahipli SQLite rezervasyonları aracılığıyla kapasiteyi koordine edebilir. VM imajları, destekleyici depolama ve geçici dizinler için örneğe özgü yerel dosya sistemi kimliklerini (`device` + `inode`) `omnitron storage roots [--vm <path>] [--backing <path>] [--scratch <path>] [--native] (--check | --review <digest>)` komutuyla kaydedin (başlangıç değerleri `OMNITRON_STORAGE_VM_ROOT`, `OMNITRON_STORAGE_BACKING_ROOT` ve `OMNITRON_STORAGE_SCRATCH_ROOT` üzerinden beslenebilir, `SavedDaemonConfig.storageRoots` altında kalıcı olarak saklanır ve RPC daemon ayarlarında hiçbir zaman dışa açılmaz). Sanal depolama kökleri yapılandırılmış yönetilen bir ana daemon üzerinde bu aynı kökler [denetleyici metrikleri rezerv korumasını](./observability.md#metric-persistence-and-confirmation) da etkinleştirir.

Üç genel alt yol, paylaşılan kabul, bütçe ve güvenilir çalışan bağlama yardımcılarını dışa açar:

- **`@omnitron-dev/omnitron/storage-batch`** (`runStorageBatch`,
  `bindStorageJob`, `openStorageJournal`, `readStorageHeadroom`,
  `storageTopology`, `storageSuccessor`, `storageRecoveryDigest`,
  `StorageJournalFullError` ile birlikte
  `StorageHeadroom`, `StoragePeak`, `StoragePeakHeadroom`,
  `StorageDeclineGuard`, `StorageDeclineGuardRequest`, `StorageDeclineRelease`,
  `StorageUnapprovedDecline`, `StorageDeclineOptions`, `StorageRecoveryOptions`,
  `StorageRecoveryPermit`, `StorageRecoveryReceipt`, `StorageRecoveryGuardRequest`,
  `StorageCommitReceipt`, `StorageCommitReadOptions`,
  `StorageJobKey`, `StorageRecovery`, `StorageObligation` tipleri) — paylaşılan cihazlar, bağlama noktası başına limitler ve VM/backing/scratch kökleri genelinde tepe büyümeyi rezerve eder (`minio-data` üzerinde `2x` büyümeyi hesaba katarak), her toplu işi taze bir gözleme karşı gönderir (`OmnitronInfra.observeStorage`, `storageStatus`, `guardStorageDecline`, `guardStorageRecovery`, `readStorageRecovery`, `reserveStorage`, `submitStorage`, `settleStorage`, `acknowledgeStorageCommit`) ve denetleyici yeniden başlatmaları boyunca bekleyen biletleri korur. `submitStorage`/`settleStorage` çağrılarında tam derin bilet eşitliği (`isDeepStrictEqual`), gönderim öncesinde **her** etkin tutmanın tam olarak yeniden kontrol edilmesi (taze gözlem çalışırken herhangi bir tutma değişirse başarısız olur) ve kapasiteyi serbest bırakmadan önce geçerli sahip ve topolojiyle eşleşen yazma sonrası taze bir gözlem (`settleStorage({ ticket, outcome, snapshot })`) zorunlu kılmak için `StorageBatch` üzerinde `observedSettlement: true` geçin (eski bir denetleyici döndürülen kiralamada `observedSettlement: true` değerini atlarsa, `runStorageBatch` korumasız bir yazma işlemine geri dönmek yerine gönderilmemiş rezervasyonu iptal eder ve `{ state: 'reconcile', batch }` döndürür). Envanteri yenilemeden veya alan rezerve etmeden, kabul ile tamamen aynı havuz bütçesi modelini kullanarak sahip kontrollü pasif temel boşluk kapasitesini (`StorageHeadroom`) veya birleştirilmiş planlanan tepe boşluk kapasitesini (`StoragePeakHeadroom`; `requiredBytes`, `deficitBytes` ve `fitsPeak` dahil) hesaplamak için `readStorageHeadroom(authority, policy, observation)` çağırın (isteğe bağlı olarak 4. argüman olarak `peak: StoragePeak` geçebilirsiniz; `storageStatus({ ...scope, headroom: snapshotId })` ise `StorageStatus.headroom` alanını sahip tarafından tutulan anlık görüntüye ve canlı tutma temel çizgisine bağlar). Örnek geçişleri boyunca topoloji anahtarlarını incelemek ve daha yeni yürütme dönemlerini doğrulamak için `storageTopology(snapshot)` ve `storageSuccessor(previous, successor)` kullanın. Sürümlendirilmiş toplu işler `reserveStorage` üzerinde 64-hex `jobVersion` ve `withdrawalDigest` gönderir (`withdrawalDigest` ayarlandığında `snapshot.readyDecline === true` gerektirir) ve talep etme/yürütme veya kapatma öncesinde hem `reserveStorage` hem de `submitStorage` sonrasında `storageStatus` üzerinden `outstandingVersionDigest`, `withdrawalDigest` ve `outstandingTopology` alanlarını doğrular; `withdrawalDigest` ayarlandığında kapasite retleri (`insufficient` / `expired` dahil `paused_capacity`), döndürülen kiralamada `observedSettlement: true` eksikliği veya gönderim öncesi bilet süresinin dolması durumunda rezervasyon korunur ve `declineReady` geri çekilmeyi doğrulayıp revizyonu ilerletene kadar `{ state: 'reconcile', batch }` döndürülür. Çalışma zamanı yeniden başlatma hazırlığı, geri alma tutması veya arka uç devri öncesinde `OmnitronDaemon`, `StorageAdmission.assertDrained()` çağırır ve herhangi bir depolama tutması, etkin düşüş veya kurtarma koruması ya da onaylanmamış `retainCommit` kapatması (`commits.pending`) sonuçlanmadan kaldığı sürece devri reddeder. Kayıp bir yanıttan sonra yeniden kapatma veya gönderme yapmadan önce `OmnitronInfra.storageStatus` üzerinden mutabakat sağlayın.
- **`@omnitron-dev/omnitron/runtime-space`** (`runtimeReserveBytes`,
  `minioHeadroom`, `storageMargin`, `RuntimeCopyRefused`) — dosya sistemi başına rezervi (1–8 GiB aralığına kırpılmış 1/64 kapasite) ve MinIO yazma boşluk payını (boyutu bilinmeyen parçalar için %1 taban artı 1 GiB veya boyutu bilinen parçalar için `2x`) hesaplar ve rezerv kontrolleri bir kopya oluşturmadan önce reddettiğinde `omnitron --json backend install` tarafından yayılan `RuntimeCopyRefused` (`kind: 'runtime-copy-refused'`) hatasını dışa açar. Console **Containers → Check space** ve `omnitron doctor --volumes-only` aynı marjları okur.
- **`@omnitron-dev/omnitron/storage-bootstrap`** (`startStorageBootstrap`,
  `StorageBootstrapOptions<Approval>`, `StorageExecutor<Approval>`) — mevcut bir çalışana katılmadan veya çalışan dışa aktarımlarından ya da yapılandırmadan yürütücüleri keşfetmeden, güvenilir sahip süreci içinde **yeni** ve adanmış tek örnekli kurulu bir `BootstrapProcess` başlatır ve kurulu Titan örneğine tek talepli bir `StorageExecutor` bağlar. Katı bir 9 anahtarlı seçenek nesnesini doğrular (özgün etkin giriş olarak `bootstrapPath`, `processName`, bir sürüm takma adı `defineSystem().name` değerinden farklı olduğunda isteğe bağlı `definitionName`, tam `root` yapıcısı, `entry.mode === 'bootstrap'` ile canlı olarak doğrulanmış `InstalledRuntimeContext`, tek talepli `executor`, nullish olmayan `approval`, isteğe bağlı `recoveryId` ve her başlangıç sınırında çağrılan `current()` canlılık/kiralama kontrolü). Bekleme modunu, `requestOnly`, `activation: 'after-ready'`, `portOffset`, `bundledModulePath`, çok örnekli havuzları veya eksik `afterCreate` kancasını reddeder. `afterCreate(app, ModuleClass)` öncesinde `executor.prepareAttachment(app, root, approval, recoveryId)` çalıştırır, `finally` bloğunda her zaman `cancel()` çağırır ve `{ staged: true }` olduğunda `attached` vaadini bekler, yürütücüyü yalnızca doğrulanan `attached === true` durumunda açık tutar ve ret, hata veya `shutdown()` durumlarında idempotent tek kapatmalı sonlandırmayı garanti eder.

### Güvenilir depolama işleri ve sınırlı yerel günlük {#trusted-storage-jobs}

İşçi çökmelerinde çift yürütme yapmadan veya ayrılmış kapasiteyi erken serbest bırakmadan ayakta kalması gereken güvenilir zamanlayıcılar için `openStorageJournal` ile `bindStorageJob` işlevlerini birlikte kullanın (bkz.
[storage-jobs.md](https://github.com/omnitron-dev/omni/blob/v0.4.51/apps/omnitron/docs/storage-jobs.md)):

- **İlke sabitleme (`StorageJobPolicy`) ve kapsam ön kontrolü (`doctor --storage-job`)**:
  `project`, `stack`, `job`, `expectedOwner`, en fazla `32` benzersiz
  `(service, role)` hedefi (`role` değeri `'postgres-data' | 'postgres-wal' |
  'minio-data'` içinde, 64 onaltılık karakterli `containerId`, `startedAt`, mutlak `mount`, pozitif
  `maxBytes`) ve isteğe bağlı `maxScratchBytes` değerlerini sabitler. Herhangi bir `'postgres-data'` sabitlemesi,
  aynı `service` için eşleşen bir `'postgres-wal'` sabitlemesi gerektirir (ve bunun tersi de geçerlidir). Alan ayırmadan veya yazma işlemi göndermeden tek bir
  `OmnitronInfra.observeStorage()` çağrısına karşı ilke kapsamını doğrulamak için
  `omnitron --json doctor --storage-job <policy.json>` (`<= 128 KiB`, çağıranın sahipliğinde,
  bağlantı veya grup/genel yazma izni yok; `--compare-volumes` ile karşılıklı
  dışlayıcıdır) komutunu çalıştırın
  (1 tabanlı hedef sıra numaralarıyla `data.jobCoverage`, `'scratch'`,
  `writeVerified: false` ve eksik kapsamda `infra.storage-job` bulgusu).
- **Çalışma zamanı ve dosya sistemi değişmezleri (`openStorageJournal`)**:
  `node:sqlite` modülünü tembel olarak yükler ve **`enableDefensive` ile `StatementSync.prototype.iterate`
  özelliklerine sahip POSIX + `node:sqlite`** gerektirir (test edilen temel sürüm:
  **Node.js 24.13.0**). Günlük yolu, `process.getuid()` sahipliğindeki `0700`
  izinli bir dizin içinde sembolik bağ içermeyen kanonik bir yol olmalı, `0600` izinli
  tek bağlantılı bir dosyaya (`umask 077` önerilir) ve SQLite dışında saklanan (`close()` sırasında sıfırlanan)
  kararlı bir 32 baytlık `integrityKey` anahtarına sahip olmalıdır. Sağlama sırasında
  `create: true` seçeneğini **bir kez** geçin ve normal başlatmalarda kullanmayın.
  Tüm üst veriler ve yuva başına kayıtlar sabit genişlikte doldurulur ve HMAC-SHA256 ile
  mühürlenir; böylece sonlandırıcı güncellemeler kapasite sınırında veritabanını asla büyütmez ve diskte
  hiçbir düz metin iş kimliği, sahip, bağlama noktası veya özet yer almaz.
- **Sınırlı kapasite (`StorageJournalFullError`)**: `maxEntries` varsayılan olarak
  ömür boyu `1024` kimliktir (uzlaşmaya varılmış ve geri alınmış girdiler dahil).
  `store.capacity()` işlevi `{ limit, used, remaining, maxDatabaseBytes,
  settlementReserveBytes, quotaBytes }` değerlerini raporlar — `maxEntries = 1024` iken
  `maxDatabaseBytes` değeri `8.25 MiB` (`(maxEntries + 32) * 8192`),
  `settlementReserveBytes` değeri `17.5 MiB` (`2 * maxDatabaseBytes + 1 MiB`) ve
  `quotaBytes` değeri `25.75 MiB` olur. Kimlik bütçesinin veya dosya sistemi kotasının tükenmesi
  `StorageJournalFullError` (`code: 'STORAGE_JOURNAL_FULL'`,
  `reason: 'limit' | 'storage'`) hatası fırlatır.
- **Yürütme, geri çekme ve çitlenmiş (fenced) kurtarma**: `store.approve(approval)` işlevini
  yalnızca daha önce görülmemiş yetkili bir işlem için çağırın, döndürülen
  `StorageJobKey` değerini kalıcı hale getirin ve `jobs.run(key.id)` işlevini çalıştırın. `run(id)` işlevi
  `observedSettlement: true` kullanır; yürütmeden önce mevcut sahibi, kalıcı iş sürümünü,
  geri çekme kanıtını ve depolama topolojisini doğrular ve belirsiz bir sonuçta
  `{ state: 'reconcile', batch }` döndürür. Bir yeniden başlatmanın ardından
  günlüğü `create: true` olmadan yeniden açın,
  `store.matchesApproval(reconstructed, savedKey)` doğrulamasını yapın ve
  `jobs.reconcile(savedKey.id)` işlevini çağırın — `reconcile` asla yeni iş ayırmaz, göndermez veya
  yürütmez ve asla `approve()` çağırmaz.
  - **`StorageApproval.evidence` ve salt okunur yükümlülük/hak talebi sorgulama**: onayları
    `'storage-job/2'` şemasına bağlamak için isteğe bağlı `evidence: { proofSha256, review }`
    (her ikisi de küçük harfli 64 onaltılık karakterli SHA-256) ekleyin (`+192` ayrılmış yuva baytı,
    `matchesApproval` içinde birebir gereklidir; eski onaylar
    `'storage-job/1'` olarak kalır). Yeni onay vermeden, hak talebinde bulunmadan, göndermeden veya uzlaşmaya varmadan
    çözülmemiş kanıtlı bir `StorageObligation` öğesini (süresi dolmuş ancak bekleyen rezervasyonlar dahil) incelemek için
    `store.readObligation(id, authority)` (`authority`:
    `storageStatus` + `observeStorage`) işlevini kullanın; sahip bileti kapattıktan sonra bile
    yerel bir `{ deadlineMs, dispatched }` anlık görüntüsü almak için `store.readClaim(key,
    approval)` işlevini kullanın (sürenin dolması hak talebini asla silmez ve her iki değer de
    uygulama işleminin kesinleştiğini kanıtlamaz).
  - **Onay öncesi reddetme korumaları (`OmnitronInfra.guardStorageDecline` ve `TrustedJournal.declineUnapproved`):**
    `approve()` kesinleşmeden önce bir adayı reddederken, `guardStorageDecline` (`StorageDeclineGuard`;
    `attemptId`, `guardId`, `owner`, `revision`, `versionDigest`,
    `topology` ve SHA-256 `guardBinding` değerlerine bağlıdır) üzerinden kalıcı bir ad alanı dışlaması edinin;
    bu, `result: 'declined-unapproved' | 'approval-won'` ve `receiptDigest` ile serbest bırakılana (veya
    `recovery: { successor, fenceDigest }` altında geri alınana) kadar `reserve`, `submit`,
    `declineReady` ve sahip devrini engeller. Yerel
    günlükte `store.unapprovedKey(input)`, `store.declineUnapproved(input)`
    (`approve()` ile atomik olarak yarışmak için aynı günlük yuvasına sonlandırıcı `'storage-job/declined-unapproved/1'`
    yazar) ve
    `store.readUnapprovedDecline(input)` işlevleri kayıp yanıtlar boyunca onay öncesi
    retleri kaydeder ve doğrular.
  - **`store.declineReady(options: StorageDeclineOptions)`**: talep edilmemiş bir `'ready'` girdisini
    atomik olarak `'withdrawn'` (`StorageJobEntry['state']`) durumuna geçirir,
    `storageStatus({ ...scope, declineId })` (`declineCheck: { id, released, sampledAfterMs }`) kontrolünü yapar,
    geri çekme gözleminin `measuredAt` değerinin `sampledAfterMs` (sahip saati) değerinden
    kesin olarak büyük olmasını şart koşar, önceki herhangi bir `approval-won` korumasını
    `release?: Readonly<StorageDeclineRelease>` aracılığıyla bağlar,
    `settleStorage({ outcome: 'declined-ready', key, proof, snapshot, submitted, release?, ticket? })` gönderir
    ve yalnızca denetleyicinin `revision + 1` düzeyinde uygulama makbuzu olmadan `declined`
    kaydettiğini doğruladıktan sonra `true` döndürür (`StorageJobJournal.withdrawalDigest?`
    kanıt özetini sağlar). Eksik bir onay bildirimi yükümlülüğü açık tutar.
  - **`store.recoverCommitted(options: StorageRecoveryOptions)` ve münhasır kurtarma oturumu ataması (`guardStorageRecovery` / `readStorageRecovery`)**: beklenmedik bir sahip kaybının ardından
    kesinlikle daha yeni bir `successor` yürütme izni (daha yüksek dönem ve özdeş kök ilke özeti)
    altında kanıtlanmış olarak kesinleşmiş, süresi dolmuş, gönderilmiş ve
    sürümlendirilmiş bir iş için acil durum tek denemelik uzlaşmasıdır.
    `readFence(key)` işlevinin bir `StorageRecovery`
    (`outcome: 'committed'`, `successor`, 64 onaltılık karakterli `fenceDigest` ve
    bir kurtarma oturumu atandığında `permitDigest`) döndürmesini, `successor` altında bilet süresinin dolmasından sonra
    iki taze gözlem yapılmasını, değişmemiş depolama
    topolojisini gerektirir ve deftere kalıcı bir `minimumEpoch` alt sınırı kaydeder. Kurtarma sırasında
    alıcı oturum oluşturulduğunda,
    `OmnitronInfra.guardStorageRecovery({ action: 'acquire', permit })` işlevini çağırmadan önce
    taze bir UUIDv4 ve tam `StorageRecoveryPermit` (küçük harfli SHA-256 `effectDigest` ve
    tam duyarlıklı `sessionDigest` dahil) kaydını kalıcı hale getirin, `readStorageRecovery(permit)`
    üzerinden `state: 'assigned'` ve `storageRecoveryDigest(permit)` değerlerini doğrulayın, `readFence(key)` içinde `permitDigest` bağlayın ve
    `permit` değerini `store.recoverCommitted` işlevine geçin (`recoveryAcquiredMs` zamanından
    kesin olarak daha sonra yapılmış bir gözlem gerektirir), `state: 'settled'` durumunu doğrulayın, alıcıda
    kalıcı hale getirin ve ardından `readStorageRecovery(permit)` `state: 'released'` bildirene kadar
    taze bir uzlaşma sonrası gözlem kullanarak `{ action: 'release', permit, recovery,
    snapshot }` ile serbest bırakın. Bir kurtarma koruması etkinken
    kabul, ret korumaları, `declineReady` (`declineCheck`
    alıkonulur) ve sahip devri engellenmiş kalır ve eşzamanlı kurtarma okuyucuları
    edilgen kalır.
  - **Korunan kesinleşme makbuzları (`retainCommit: true`, `store.readCommitted`, `acknowledgeStorageCommit`)**:
    hem `StorageJobPolicy` hem de `openStorageJournal` üzerinde `retainCommit: true` ayarlayarak
    **yeni** bir günlükte etkinleştirin (ilke mührünü ve iş sürümünü değiştirir;
    `snapshot.commitReceipts === true` ve `proofSha256` + `review` içeren
    `StorageApproval.evidence` gerektirir). Denetleyici,
    devam eden korunan bekletmeler ve onaylanmamış uzlaşmalar arasında paylaşılan **256** kesinleşme yuvasından 1'ini ayırır
    (dolduğunda tahliye olmaksızın `reason: 'busy'`, `resource: 'commit limit'` ile `paused_capacity` döner;
    geri alma veya iptal yuvayı serbest bırakırken normal bir kesinleşme yuvayı atomik olarak
    uzlaşma özetiyle değiştirir ve onaylanana kadar `assertDrained()` işlevini engeller).
    Daha sonraki bir toplu işlem başladıktan sonra veya bir sahip çökmesinden sonra bile (açık bir
    `successor` izniyle), `store.readCommitted({ key, approval, authority,
    successor? })` iki edilgen tam anahtar `storageStatus` kontrolü (en son kapasite örneğini
    değiştirmeden) ve iki bağımsız `readReceipt`
    kontrolü gerçekleştirerek `{ key, outcome: 'committed', settledRevision,
    successor?, proofSha256, review }` döndürür. Önce yerel uygulama işlemini kesinleştirin,
    ardından `authority.acknowledgeStorageCommit(receipt)` işlevini seri olarak çağırın
    (kayıp bir yanıttan sonra kapsam başına yalnızca en son tam ACK değerini tekrarlayın).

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

Bir yığını eski ana makine sahipliğindeki altyapıdan (`postgres`,
`minio`, `nominatim`) taşırken, `OmnitronRetainedBindings` (`omnitron retained-bindings`)
yerel Unix soketi üzerinden çift taraflı Ed25519 + X25519 ECDH-ES/A256GCM mühürlemesi kullanan
açık bir emanetçi protokolü olarak çalışır:

| Komut | Etki |
| ----- | ---- |
| `omnitron retained-bindings identity` | Çift taraflı mühürleme için emanetçi açık anahtar kimliğini yazdır |
| `omnitron retained-bindings approve <ticket> --expect <sha> --declaration <file> [--comparison <file>] [--options <file>]` | İncelenmiş bir eski bağlama biletini tam bildirim özetine karşı onayla |
| `omnitron retained-bindings apply <id> --expect <sha> (--source-approval <file> \| --capsule <file>) --out <new-file>` | Onaylanmış bir bağlama kapsülünü mühürle veya yeni bir çıktı dosyasına uygula |
| `omnitron retained-bindings revoke <id> --expect <sha>` | Daha önce onaylanmış bir bağlama biletini iptal et |

## CLI yüzeyi {#cli-surface}

| Komut | Etki |
| ----- | ---- |
| `omnitron infra up` | Tüm altyapıyı sağla |
| `omnitron infra down` | Sahip olunan bağımsız kapsayıcıları gözlemlenen Docker kimliklerine göre durdur ve kaldır. Birimleri korunur. Eski `--volumes` bayrağı hata döndürür. |
| `omnitron infra status [--stack <project>/<stack>]` (`ps`) | Yerel ana makine envanteri veya seçilen yığının gözlemlenen kapsayıcıları ve kurulumu |
| `omnitron infra logs [service] [-f] [-n N]` | Kapsayıcı günlüklerini izle |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Yerel yığının PostgreSQL kabuğunu aç veya bir kez SQL çalıştır. Komut, istemci çıkış durumunu döndürür. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Yerel yığının Redis kabuğunu aç veya seçilen veritabanında bir Redis komutu yürüt. |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | Kayıtlı bir yığın için taşıma işlemlerini incele, yürüt veya denetle (`--release --ledger` ile hazırlanmış yerel sürüm taşımaları dahil) ya da bağımsız çalışma alanı taşıma betiklerini bağımlılık sırasına göre çalıştır. Bkz. [Veritabanı taşıma işlemleri](./migrations.md#preview-and-diagnosis). |
| `omnitron infra reset --yes` | Sahip olunan bağımsız kapsayıcıları yeniden oluştur ve mevcut birimlerini yeniden kullan. |

Tek bir ana makinede birden fazla yığın aynı hizmete sahip olduğunda, sahip yığını açıkça seçin. CLI, proje ve yığın etiketlerini eşleştirir ve incelenen kapsayıcıyı kimliğine göre açar. Kapsamlı uygulama veritabanının eksik olması komutu hatayla sonlandırır. Uzak bir yığın için kendi düğümünde bir terminal açın ve komutu orada çalıştırın.

```bash
omnitron infra psql payments --stack sample/dev -c 'SELECT current_database()'
omnitron infra redis-cli --stack sample/dev --db 3 XLEN orders
```

→ Tam başvuru: [CLI / Altyapı](./cli.md#infrastructure).

## Hata modları {#failure-modes}

| Belirti | Neden | Çözüm |
| ------- | ----- | --- |
| Uygulama "waiting for infrastructure" aşamasında takılı kalıyor | Kritik servis sağlıksız veya zaman aşımına uğruyor | Kontrol etmek için `omnitron infra status` çalıştırın; `startupTimeout` değerini artırın |
| `omnitron infra up` port çakışması bildiriyor | İki yığın aynı port için yarışıyor | Yığın ayarlarında `portOffsets` kullanın |
| Uzlaştırıcı bir konteyneri sürekli yeniden oluşturuyor | İmaj değişmiş ancak önbellek bayat | `docker pull` veya `omnitron infra reset` çalıştırın |
| Uygulamada hayalet ortam değişkenleri var | Eski servis bildirimi temizlenmemiş | Hayalet temizleyici bunu otomatik olarak halleder; saklama penceresinden sonra yeniden çalıştırın |
| Sağlık kontrolü geçiyor ancak uygulama bağlanamıyor | Ağ güvenlik duvarı / Docker ağı uyuşmazlığı | Konteynerin doğru ağda olduğunu doğrulayın; `omnitron infra logs <service>` çıktısını kontrol edin |

## Anti-pattern'ler {#anti-patterns}

- **Uygulama kodunda `DATABASE_URL` değerini sabit kodlamak.** Alt sistemin temel
  amacı bu değeri enjekte etmektir. `process.env.DATABASE_URL` üzerinden okuyun.
- **Temel servislerde `critical: true` ayarını atlamak.** Bu ayar olmadan
  uygulama, veritabanı hazır olmadan başlar ve sert biçimde çöker. Varsayılan
  değer `true` olarak gelir; olduğu gibi bırakın.
- **Dev ve staging ortamları arasında DB ofsetleri olmadan tek bir `redis`
  örneğini paylaşmak.** Anahtar uzayları çakışır. `portOffsets` ve
  `redisDbOffset` kullanın.
- **Bir veritabanını temizlemek için konteyner sıfırlama kullanmak.** Sıfırlama işlemi adlandırılmış birimleri korur. İçeriği değiştirmek için veritabanının kendi gözden geçirilmiş bakım prosedürünü kullanın.
- **Ortam şablonlarına gizli bilgileri düz metin olarak gömmek.**
  `${secret:X}` şablonunu kullanın; arka plan servisi enjeksiyon sırasında şifreyi çözer.
- **Çözümleyiciyi atlayarak Docker compose dosyalarını elle yazmak.**
  `omnitron.config.ts` dosyasından sapmalar uzlaştırıcıda sürekli yeniden oluşturma döngüsüne yol açar.

## Sağlama öncesi hazırlık durumu {#readiness-before-provisioning}

Bir ortamı başlatmadan önce `omnitron stack diagnose <project> <stack>` komutunu veya **Stacks → Diagnose** ekranını kullanın. Bu işlem uygulama kancalarının bir deneme çalıştırması değil, bir gözlem adımıdır. Port ayırmadan veya yeni bir sahip kaydetmeden, sağlama işlemiyle aynı çözümleyiciyi kullanarak yerel altyapı planını çözümler.

Otomatik olarak çıkarılan veritabanı ve bucket gereksinimleri, açıkça tanımlanan port veya kimlik bilgisi geçersiz kılmaları sonrasında da korunur. Aynı konteyner için çakışan bildirimler, sessizce ilk uygulamanın spesifikasyonunu seçmek yerine planı reddeder. Geçersiz bir servis ön ayarı, farklı bir eski plana geri dönmek yerine çözümlemeyi başarısız kılar. Kapsam için [Console hazırlık raporları](./console.md#stacks) ve otomasyon için [CLI çıkış kodları](./cli.md#stack-management) belgelerine bakın.

## Ayrıca bakınız {#see-also}

- [Yapılandırma](./configuration.md) — `infrastructure: { ... }` bölümünün bulunduğu yer
- [CLI](./cli.md#infrastructure) — `omnitron infra ...`
- [Servis referansı](./services-reference.md) — `OmnitronInfra` metotları
- [Mimari](./architecture.md#infrastructure-subsystem) — bu yapının mimarideki yeri
