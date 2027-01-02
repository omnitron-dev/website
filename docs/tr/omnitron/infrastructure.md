---
sidebar_position: 8
id: "tr/omnitron/infrastructure"
slug: "/tr/docs/omnitron/infrastructure"
title: "Altyapı"
description: "Postgres / Redis / S3 / özel konteynerlerin bildirimsel tedariki."
locale: "tr"
canonicalId: "omnitron/infrastructure"
canonicalSha256: "c25c763c21affd96"
---

# Altyapı {#infrastructure}

Omnitron, altyapıyı **uygulamalarınızın bildirimsel bağımlılıkları** olarak ele alır. Bir uygulama neye ihtiyacı olduğunu bildirir (bir Postgres veritabanı, bir Redis örneği, özel bir blokzincir daemon'ı, herhangi bir şey). Sahip olan stack, eksik servisleri sağlar, bağlantı parametrelerini çözümler ve bunları uygulama başlatılırken enjekte eder. Bir node tahsisi veya harici olarak yönetilen bir stack, bu servislerin başka bir kopyasını oluşturmadan açık bağlantı ayarlarını kullanır.

Yerleşimleri ve bağlamaları incelemek için [topoloji çalışma alanını](./topology.md) kullanın. Node'lar arası onarım, kaynak duyarlı yerleşim ve veri kurtarma [kontrol düzlemi tasarımını](./resilient-control-plane.md) izler; tek başına bir konteyner sağlamak bu garantileri uygulamaz.

`apps/omnitron/src/infrastructure/` dizinine göre doğrulanmıştır:

:::filetree{title="infrastructure/"}
- `infrastructure.service.ts` — orkestratör servisi
- `service-resolver.ts` — stack başına doğru sağlayıcıyı seçer
- `container-runtime.ts` — Docker sağlayıcısı
- `stack-infra-manager.ts` — stack başına yaşam döngüsü
- `server-registry.ts` — bare-metal bağlantı kayıt defteri
- `config-normalizer.ts` — şema doğrulama
- `host-ingress.service.ts` — Paylaşımlı host ingress yaşam döngüsü
- `host-ingress-config.ts` — Host ağ geçidi yapılandırması
- `infrastructure-gate.ts` — hazırlık bariyeri (bağımlılıklar sağlıklı olana kadar uygulama başlangıcını engeller)
- `phantom-endpoint-janitor.ts` — Ölü çözümlemeleri temizler
- `presets/` — yerleşik hazır ayarlar (postgres, redis, minio, openresty, tor)
- `runtime/` — Sağlayıcı çalışma zamanı sözleşmeleri
- `types.ts` — herkese açık tipler
:::

## İki bildirim katmanı {#two-layers-of-declaration}

| Katman | Ne bildirirsiniz | Nerede |
| ------ | ---------------- | ------ |
| **Ekosistem** | Tüm proje için hangi servislerin mevcut olduğu | `omnitron.config.ts` → `infrastructure: { ... }` |
| **Uygulama** | Bu belirli uygulamanın neye ihtiyacı olduğu | `config/default.json` → `omnitron: { ... }` |

Ekosistem katmanı "5432 portunda şu veritabanlarıyla Postgres çalıştırıyoruz" der; uygulama katmanı ise "bu ortam değişkenleriyle `main` veritabanına erişime ihtiyacım var" der. Çözümleyici ikisini birbirine bağlar.

## Altyapı sahipliği {#infrastructure-ownership}

Bağımlılık keşfi, bir uygulamanın neye ihtiyacı olduğunu yanıtlar. Her node'a bu bağımlılığı sağlama veya migration'larını çalıştırma izni vermez. Bir stack'in `infrastructureOwnership` alanı bu sorumluluğu bildirir:

| Mod | Sorumluluk |
| --- | --- |
| `stack` (varsayılan) | Stack, keşfedilen gereksinimleri altyapı bildirimleriyle birleştirir, servisleri sağlar ve migration'larının sahibi olur |
| `controller` | Oluşturulan yerel bir node tahsisi, uygulamaları controller tarafından sağlanan bağlantı ayarlarını kullanarak başlatır; `managedOrigin` alanı kaynak proje/stack'i tanımlar |
| `external` | Stack, uygulamaları açıkça yapılandırılmış mevcut servislere karşı başlatır; harici bir operatör sağlama ve migration'lardan sorumludur |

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

Controller, kaynak stack'in altyapısından sorumlu olmaya devam eder. Node tahsisinin yeniden başlatılması, uygulama gereksinimlerini yeni `sample/deployed` konteynerler olarak yeniden yorumlamamalı, varsayılan veritabanı/Redis uç noktalarını ikame etmemeli veya migration'ları yeniden çalıştırmamalıdır. Oluşturulan tahsis, çözümlenmiş uygulama yapılandırmasını ve açık kaynak bağlamasını korur. Bu durum Omnitron'un sağlama ve migration aşamalarını yönetir; uygulama tarafından yönetilen başlatma kancaları (startup hooks) yine uygulamanın kendi yapılandırmasını izler ve aynı sahiplik politikasına uymalıdır.

Sahip olmayan (non-owning) modlar yalnızca yerel uygulama tahsisleri için geçerlidir, controller'ın uzak/küme (cluster) stack'i için geçerli değildir. Stack düzeyindeki altyapı bildirimlerini ve `serviceOverrides` ayarlarını reddederler ve diğer stack'lere ait ekosistem varsayılanlarını yok sayarlar; uygulama bağlantılarını açıkça sağlayın. Sahip olan bir stack, yalnızca bazı bağımlılıklar harici olduğunda servis bazlı harici geçersiz kılmalar kullanmaya devam edebilir. Sahiplik tanılamaları bu durumları kullanılamayan bir Docker daemon'ından ayırt eder. Uç nokta erişilebilirliği, kimlik bilgileri ve şema uygun kontrollerle doğrulanana kadar harici hazırlık durumu **bilinmiyor** olarak kalır; sağlama aşamasının atlanması bir veritabanının hazır olduğunun kanıtı değildir.

Bir sahiplik yenilemesi, bir stack sahip olmaktan çıktığında güncelliğini yitirmiş süreç içi izleyicileri serbest bırakabilir. Konteynerleri durdurmaz veya kaldırmaz, birimleri (volumes) değiştirmez ya da migration çalıştırmaz. `managedOrigin` içeren ancak açık bir sahiplik modu bulunmayan eski bir tahsis, taşınana kadar güvenli şekilde başarısız olur (fail closed). Daha eski, bağlanmamış oluşturulmuş bir yapılandırma adından tanımlanamaz; denetlenmiş bir kaynak bağlaması ve uyumlu bir çalışma zamanı gerektirir. Yeni oluşturucu, çalışan node'ları geriye dönük olarak düzeltmez.

`--keep-infrastructure` ile yapılan bir bakım durdurması da kalıcı bir koruma politikasını muhafaza eder. Gözden geçirilmiş koruma başlatması, yeniden sağlama yapmadan veya kurulum ve migration'ları yeniden çalıştırmadan mevcut yerel kaynakları yeniden kontrol eder. Düz başlatmalar ve otomatik başlatma bu politikayı aşamaz. Korunan sürümü devam ettirirken [koruma başlatma incelemesini](./cli.md#restart-with-preserved-infrastructure) izleyin; yalnızca bu değişiklikler amaçlandığında ayrıca gözden geçirilmiş mutabakatı (reconciliation) seçin.

## Hazırlık durumu gerekli servis kurulumunu içerir {#readiness-includes-required-service-setup}

Çalışan bir konteyner, başarılı bir yerel sağlık yoklaması ve tamamlanmış servis kurulumu ayrı gerçeklerdir. Omnitron üçünü de saklar. `postProvision` içeren bir hazır ayarın, altyapı hazır hale gelmeden önce başarıyla tamamlanması gerekir. PostgreSQL veritabanı oluşturma ve gerekli eklentiler ile anonim erişimi devre dışı bırakılmış MinIO bucket oluşturma işlemleri zorunlu kurulum adımlarıdır. Kısmi başarı, stack'in hazır olarak raporlanmasına izin vermez; tanılama başarısız olan bildirimi tanımlar.

Kurulum durumunu ve nedenini görmek için `omnitron infra status --stack <project>/<stack>` veya `omnitron stack status <project> <stack>` komutunu kullanın. Console da aynı kanıtı Containers ve stack altyapısı bölümlerinde gösterir. Docker sağlık sütunu yerel yoklama sonucu olarak kalır; başarısız bir kurulumun yanında `healthy` yazabilir. `pending` kurulumun tamamlanmadığı anlamına gelir, `ready` gözlemlenen konteyner nesli için tamamlanmayı onaylar ve `failed` nedenini içerir. Eksik bir kurulum gözlemi **doğrulanmamış** sayılır; daha eski bir daemon veya yalnızca yerel (native-only) bir listeleme kurulumun başarılı olduğunu kanıtlayamaz. Yerel daemon kullanılamadığında, kapsamı belirtilmemiş `infra status` komutu yalnızca yerel verileri etiketler.

`--stack` olmadan envanter bu makineyi kapsar. `--stack example/dev` ile controller herkese açık proje ve stack'i çözümler, ardından kayıtlı sahiplik etiketlerine göre yerel konteynerleri seçer. Uzak veya küme stack'i için yanıt node'larından gelir. Sıfır servis bildiren bir node, envanterini bildirmeyen bir node'dan ayrı olarak tanımlanır. Eksik node bazlı kapsama sıfır olmayan bir çıkış kodu döndürür ve yanıt veren node'lardan gelen satırları korur. Controller istenen stack'i çözümleyemezse komut hatayı raporlar.

Başarısız kurulum, yerel sağlık durumu izin verdiği sürece sınırlı geri çekilme (bounded backoff) ile yeniden denenir. Bu işlem aksi halde sağlıklı olan bir konteyneri yeniden başlatmaz. Yeni konteyner kimliği, yeniden başlatma zamanı veya değişen kurulum bildirimleri önceki onayı geçersiz kılar. Backend devri gözlemleri korur; yerel yoklama başarısız bir kurulumu silemez. Daha eski bir backend, geri alma (rollback) sonrasında bu yeni kurulum tanılamalarını zorunlu kılmaz.

Özel hazır ayar kancaları idempotent olmalı ve herhangi bir zorunlu adım hatasında istisna fırlatmalıdır. PostgreSQL eklentileri seçilen imajda mevcut olmalıdır. MinIO kurulumu yeniden denemeleri, daha eski bir yapılandırma tarafından oluşturulmuş bir bucket için bile `anonymous=none` ayarını geri yükler. Kurulum hataları Titan tanılamalarını kullanır ve metni sınırlandırmadan önce bilinen servis kimlik bilgilerini sansürler. Bir altyapı hazırlık sonucu; uygulama şema migration'larını, harici servisleri veya uçtan uca uygulama sağlığını doğrulamaz; bunların ayrı kontrolleri vardır.

Yerel regresyon kontrolü `node test/runtime/preset-readiness.mjs dist` (derlemeden sonra `apps/omnitron` içinden), önbelleğe alınmış PostgreSQL ve MinIO hazır ayar imajlarını gerektirir. Yalnızca ağı veya yayınlanmış portları olmayan, sınırlı CPU/bellek ve bellek destekli verilere sahip özel konteynerler oluşturur ve ardından tam olarak bu konteynerleri kaldırır.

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

- **Hazır ayar kısayolu** — `{ preset: 'postgres', config?: {...} }`. Hazır ayar kayıt defteri tam bir `IServiceRequirement` yapısına genişler.
- **Tam gereksinim** — özel servisler için doğrudan `IServiceRequirement` nesnesi.

### Yerleşik hazır ayarlar {#built-in-presets}

| Hazır ayar | Tür | Varsayılan portlar | Notlar |
| ---------- | --- | ------------------ | ------ |
| `postgres` | database | `5432` | Yapılandırılabilir eklentiler, veritabanları, sürüm |
| `redis` | cache | `6379` | Yapılandırılabilir maxmemory politikası |
| `minio` | storage | `9000` (API), `9001` (console) | Bucket'lar, kota, genel/özel (public/private) |
| `openresty` | gateway | `8080` | `configDir` bağlar, çalışırken yeniden yüklenebilir Lua |
| `tor` | daemon | yapılandırılabilir | Gizli servis desteği |

Hazır ayarlar sürümlendirilmiştir: omnitron sürümünü yükseltmek hazır ayar varsayılanlarını değiştirebilir, ancak her proje kendi ekosistem yapılandırmasını sabitler.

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

Geriye dönük uyumluluk için hâlâ çalışır, ancak bundan sonra birleşik `services: { ... }` eşlemesi kanonik biçimdir.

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

### Kısayol mantıksal değerleri (booleans) {#shorthand-booleans}

| Bildirim | Etki |
| -------- | ---- |
| `"database": true` | Paylaşımlı Postgres'te bu uygulama için otomatik olarak bir veritabanı oluşturur; `DATABASE_URL` enjekte eder |
| `"database": { "dialect": "mysql" }` | Lehçe ipucu (hazır ayar mimarisi alternatifleri destekler; bugün yalnızca `postgres` yerleşik olarak gelir) |
| `"redis": true` | Paylaşımlı Redis konteynerinde otomatik olarak bir Redis DB indeksi atar; `REDIS_URL` enjekte eder |
| `"s3": true` | Paylaşımlı MinIO üzerinde varsayılan bucket (`image` / `docker.image` ile sabitlenmedikçe birlikte gelen MinIO Dockerfile'ından derlenir) |
| `"s3": { "bucket": "X", "quota": "10gb" }` | Kotalı adlandırılmış bucket |

`database.dedicated` ve `redis.dedicated`, gelecekteki uyumluluk için TypeScript arayüzünde mevcuttur ancak çözümleyici tarafından **okunmaz** — bir stack'teki her uygulama tek bir PostgreSQL konteynerini (ayrı veritabanları) ve tek bir Redis konteynerini (ayrı DB indeksleri) paylaşır. Bir uygulama yalıtılmış bir sunucu gerektirdiğinde ayrı bir stack veya açık bir `serviceOverrides.external` host'u kullanın.

### Özel altyapı {#custom-infrastructure}

Hazır ayarların ötesinde altyapıya ihtiyaç duyan uygulamalar için, `infrastructure: { <name>: {...} }` altında tam bir `IServiceRequirement` bildirin.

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
| `${host}` | Sağlayıcı tarafından çözümlenmiş ana bilgisayar adı / IP |
| `${port:<name>}` | Adlandırılmış port için çözümlenmiş port |
| `${secret:<name>}` | Çalışma zamanında şifresi çözülmüş gizli (secret) değer |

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

`networkMode` değerini stack düzeyinde veya ortam değişkeni aracılığıyla ayarlayın; çözümleyici eşleşen varyantı seçer. Bir stack geçersiz kılması, halihazırda varsayılan bir `networkMode` bildiren bir serviste `networkMode` değiştirdiğinde, etkin sağlayıcı (`docker` veya `bareMetal`) için bildirilmiş bir varyant gereklidir ve temel blokta bulunan her komut veya şablon alanı (Docker için `command`/`entrypoint`; bare-metal için `unitTemplate`/`configTemplate`/`installCommand`) orijinal ağın komutunu sessizce devralmak yerine varyant veya geçersiz kılma tarafından açıkça sağlanmalıdır.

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

**Altyapı kapısı** (`infrastructure-gate.ts`), her `critical: true` servis sağlıklı olana kadar uygulamanın başlamasını engeller. Kritik olmayan servisler en iyi çaba (best-effort) esasına göre ele alınır.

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

- `external: { host, ports, secrets?: Record<string, string | SecretRef> }` — sağlama (provisioning) işlemini devre dışı bırakın, mevcut bir sunucuya yönlendirin.
- `docker: { ... }` — Docker yapılandırmasını geçersiz kılın.
- `bareMetal: { ... }` — bare-metal yapılandırmasını geçersiz kılın.
- `startupTimeout?: number` — başlangıç hazırlık zaman aşımını (ms) geçersiz kılın.
- `critical?: true` — isteğe bağlı bir servisi bu yığın için zorunlu duruma yükseltin; uygulama kapsamlı bir geçersiz kılma (`app/service`), paylaşılan bir `critical: true` ayarını gevşetemez.
- `internalProbeAuth?: 'basic' | 'digest'` — `/run/probe/health.netrc` konumuna bağlanan özel salt okunur bir `probe-netrc` birimiyle [sınırlı JSON-RPC sağlık yoklamalarını](#bounded-jsonrpc-probes) zorunlu kılın (`boundedProbe: true`, `requireResult: true`, `resultProfile: 'strict-v1'`, satır içi `jsonrpc.auth` yok). Uygulama kapsamlı geçersiz kılmalar paylaşılan bir `internalProbeAuth` değerini değiştiremez.
- `disabled: true` — bu yığın için bu servisi tamamen atlayın.

Geçersiz kılmalar `<appName>/<serviceName>` anahtarları kullanılarak
uygulama kapsamlı olarak da tanımlanabilir:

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
3. Konteyneri bildirilen portlar / birimler / ortam değişkenleriyle başlatır.
4. Sağlıklı olana (veya `startupTimeout` süresine) kadar Docker'ın sağlık denetimini yoklar.
5. `ContainerState` durumunu çözümleyiciye bildirir.

Konteyner yaşam döngüsü uzlaştırılır — sağlayıcı, bildirilen servislerin
çalışan konteynerlerle eşleştiğini periyodik olarak doğrular. Sapma
gösteren konteynerler yeniden başlatılır; sahipsiz kalanlar kaldırılır.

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

`volumes` alanının bir dizi değil, **harita** (`name → path | spec`) olduğuna ve
konteyner ortam değişkenlerinin `env` değil `environment` olduğuna dikkat edin.
`privileged` / `capabilities` alanı yoktur.

#### Yalıtılmış dahili servis grupları {#isolated-internal-service-groups}

`docker.network: { name: '<group>', internal: true }` ayarlamak, bir servisi
sahiplik etiketlerine (`omnitron.network-group`, `omnitron.network-id`) sahip
`omni-internal-<sha256([project, stack, group])>` adlı yığın içi yalıtılmış bir
Docker köprüsüne dahil eder. Sıradan ağların ve kısaltılmış Docker ağ
kimliklerinin dahili bir gruba katılması reddedilir. Dahili servisler katı
sıkılaştırma kuralları uygular:

- **Gözetimsiz yeniden başlatma veya ayrıcalık yükseltme yok:** `restart`
  varsayılan olarak `'no'` değerini alır ve bunu gerektirir (ayrıca korunan 255
  çıkış kodlu gözetimsiz yeniden başlatma devre dışı bırakılır), `critical`
  değeri `false` olamaz, `extraHosts`, `docker.sock` bağlamaları, ana makine
  ad alanları (host namespaces) ve ayrıcalık yükseltmeleri yasaktır ve
  yayımlanan dinleyiciler yalnızca loopback (`127.0.0.1`) ile sınırlıdır.
- **Açık port yayımlama (`publishPorts`):** loopback dinleyicilerini
  birbirinden farklı adlandırılmış portlardan oluşan boş olmayan bir listeyle
  sınırlandırın. Uygulama ortam değişkeni şablonları `${port:<name>}` yalnızca
  yayımlanan portlara başvurabilir, konteyner sağlık denetimleri dahili
  konteyner portlarını kullanmaya devam eder ve uygulama kapsamlı geçersiz
  kılmalar paylaşılan bir `publishPorts` listesini çıkaramaz veya genişletemez.
- **Rootless özel birim sabitleme:** yeni adlandırılmış birimler yalnızca yerel
  bir rootless Docker motorunda (`name=rootless`) boş `_data` dizinlerinden
  ayrılır; `omnitron.volume-owner`, yeni bir UUIDv4 `omnitron.volume-creation`
  ve yalnızca doğrulanmış öncül yeniden oluşturmalar boyunca ileri taşınan bir
  SHA-256 `omnitron.internal-volumes` makbuzu kaydeder.
- **Worker gözlemi:** denetleyici `managedServiceGroups` bilgisini düğüm
  tahsislerine yayar, başlatmadan önce konteyner, süreç ve uç nokta kimliklerini
  sabitler, bu uygulamadaki denetlenen süreçleri `critical: true` olarak zorlar
  ve `RUNTIME_CONTEXT.observeInternalGroup(group)` metodunu sunar (yalnızca tüm
  worker'lar ve bunların başlatma sürümü çevrimiçi olarak doğrulandığında
  `workersReady: true` döndürür). Bkz.
  [Orchestrator — dahili servis gözlemi](./orchestrator.md#internal-service-group-observation).

### Konteyner kaynak sınırları {#container-resource-limits}

`docker.resources` servis konteynerlerine ve Docker uygulamalarına aynı
ayırıcı (allocator) üzerinden uygulanır:

```typescript
resources: {
  memory: '512m',
  memoryReservation: '256m',
  cpus: 0.5,
  shmSize: '64m',
}
```

Bellek boyutları Docker'ın ikili birimlerini kullanır. Pozitif bir RAM sınırı
veya rezervasyonu en az 6 MiB olmalıdır; bir rezervasyon sıfırdan farklı bir
kesin sınırı aşamaz. Rezervasyon esnek bir hedeftir, kesin bir üst sınır
değildir. Sıfır bellek veya CPU değeri o sınırı kaldırır; takas (swap) alanını
yapılandırmaz. CPU değerleri sonlu, negatif olmayan ve nano CPU'larda tam
olarak temsil edilebilir olmalıdır. Sıfır paylaşımlı bellek boyutu Docker'ın
varsayılanını seçer. Üst düzey `docker.shmSize` mevcut olduğunda
`docker.resources.shmSize` değerini geçersiz kılar.

Doğrulama; ağlar, birimler veya konteynerler oluşturulmadan önce çalışır.
Oluşturma sonrasında Omnitron, CPU kotası geçersiz kılmaları da dahil olmak
üzere gerçek Docker `HostConfig` yapılandırmasını kontrol eder; tek başına
istenen belirtim etiketi sınırların uygulandığının kanıtı değildir. Aynı gözlem
altyapı uzlaştırmasına ve devir benimsenmesine (handoff adoption) de katılır.

**Mevcut dağıtımlar:** önceki sürümler kaynak bildirimlerini Docker'a iletmeden
tutabiliyordu. Uzlaştırma artık durum bilgili (stateful) servisler de dahil
olmak üzere bu konteynerlerin yeniden oluşturulması gerektiğini bildirir. Bir
bakım penceresinden önce planı, adlandırılmış birimleri, imaj sabitlemelerini ve
gerçek sınırları inceleyin. Bir arka uç devri (backend handoff), uyumsuz
altyapıyı sessizce kabul etmek yerine reddetmelidir; yeniden oluşturma
gerektiğinde yedek konteyner kimliklerinin oluşması beklenir. Mevcut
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
başlatmalarında korunur. Bağlama noktaları (bind mounts) ana makine yollarından
olduğu gibi okur.

## Bare-metal sağlayıcısı {#bare-metal-provider}

`prod` yığınları (veya Docker istemediğiniz herhangi bir yer) için bare-metal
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

Yönetmediğiniz harici bir ana makine için `external: { host, ports }` içeren bir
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

Burada bir servis keşif katmanı yoktur (`consul` / `k8s` sağlayıcısı bulunmaz)
— bare-metal yapılandırması kurulum + disk üzerindeki düzeni tanımlar. Canlı
harici uç noktalar `serviceOverrides.external` aracılığıyla bağlanır.

### Ana makine paketlerini izleme {#tracking-host-packages}

Ana makine bağımlılıklarını onları tüketen bare-metal varyantı altında bildirin. Örneğin, sistem Tor vekil sunucusu kullanan bir servis, ana makine dağıtımının kararlı (stable) sürümünü izleyebilir.

```json
{
  "apt": {
    "latest": ["tor", "tor-geoipdb"],
    "repository": "https://deb.torproject.org/torproject.org"
  }
}
```

İsteğe bağlı HTTPS deposu kendi `<VERSION_CODENAME>/main` ikili kanalını seçer. Bunu düğümde kapsamlı bir `Signed-By` anahtarıyla yapılandırın. Bir depo olmadan adayı ana makinenin APT politikası seçer. `Requires=tor@default.service` gibi bir systemd bağımlılığı servisleri sıralar ve paket sürüm kısıtlaması taşımaz.

`omnitron infra inspect <project>/<stack>` yerel dizinleri okur ve kurulu ile aday sürümleri, paket bekletmelerini ve kaynak uyuşmazlıklarını raporlar. Yöneticiler aynı kanıtları Console'da **Stacks → Diagnose → Inspect hosts** altında okuyabilir. Yığın sağlaması, sürümleri çözümlemeden önce ayrıcalıksız özel bir `0700` APT durum dizininde paket listelerini yeniler. Önizleme, yeni geçişli bağımlılıkları listeler. Sağlama, seçimi tekrar kontrol eder ve kaldırmaları, sürüm düşürmeleri, diğer kurulu paketlerdeki değişiklikleri veya değişen bağımlılık kümesini reddeder. Paket bakımcısı betikleri servisleri yeniden başlatabilir, bu nedenle canlı bir yükseltmeyi bir bakım penceresinde inceleyin. Paket denetimleri inceleme ve sağlama sırasında çalışır. Dağıtımlar arasında güncellemelere ihtiyaç duyduğunuzda ana makinede zamanlanmış yama bakımı yapılandırın.

Dağıtım paketleri yerine doğrulanmış arşivler olarak sunulan bare-metal servisler için `binaryRelease` (`name`, `version`, `executables` ve her mimari için `url`, `sha256` ve isteğe bağlı `directory` içeren `archives[arch]`) bildirin. Sağlama, arşiv özetini (digest) doğrular ve çalıştırılabilir dosyaları ana makinenin Python 3.9+ doğrulayıcısını kullanarak `/opt/omnitron/binaries/<name>/<version>` altına çıkarır.

Docker `tor` ön ayarı ayrı bir paket yaşam döngüsüne sahiptir. Alpine 3.24 giriş noktası, konteynerde zaten kurulu bir paket olduğunda bile başlangıçta Tor'u kararlı daldan çözümler. Çalışan süreçler yeniden başlatılana kadar mevcut ikili dosyalarını korur. Sistem vekil sunucusunu ve onion ağ geçidini bağımsız olarak inceleyin.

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

Sağlık durumu yalnızca konteyner `running` iken geçerli bir Docker yoklamasıdır.
Durdurulmuş, duraklatılmış veya yeniden başlatılan bir konteyner kendi yaşam
döngüsü durumunu ve `health: none` bilgisini bildirir; Docker'ın önceki
çalıştırmasından kaydettiği yoklama güncel bir karar olarak yeniden kullanılmaz.
`startedAt` ve `healthCheck` (`{ completedAt, exitCode }`),
`IStackInfraStatus['services'][name]` üzerinde yalnızca konteyner `running`
olduğunda, `exitCode` güvenli bir tam sayı olduğunda ve nanosaniye duyarlıklı
karşılaştırma `completedAt >= startedAt` koşulunu doğruladığında doldurulur —
aynı milisaniye içinde bile olsa daha önceki bir konteyner örneğinden kalan
yoklamalar atılır. `healthCheck`, tamamlanan son yerel yoklama için tanılama
meta verisidir (toplam `health` durumundan farklıdır ve daha yeni bir yoklama
tamamlanmadığı sürece sorgular arasında tekrarlanabilir). Koruma kabulü
(preservation admission) ve `doctor` (`infra.health-probe`) taze yerel
yoklamaları zorunlu kılar: mevcut `(containerId, startedAt)` için tamamlanan en
son yoklama eksikse, bayatsa (varsayılan olarak 60 saniyeden veya
`interval + timeout` süresinden eskiyse) ya da başarısızsa (`exitCode !== 0`
veya `failingStreak > 0`), Docker'ın toplam `healthy` dizesi artık yeterli
değildir; koruma ön denetimi, aksi halde sağlıklı ve değişmemiş bir konteyner
nesli üzerinde bayat veya başarısız bir yoklama bulunduğunda `probe-pending`
bildirir (başlangıç sonrası kabulün gözlem süresi sınırı içinde beklemesine
olanak tanır) ve yoklama kanıtı sağlanamadığında `probe-unverified` ile
engeller. Çıkış hataları, OOM sonlandırmaları ve nedenleri `error` içinde
erişilebilir kalır. Aynı okuma CLI, Console (**Not ready**) ve topolojiyi besler.

Yerel bir Docker daemon yeniden başlatmasının ardından, `255` koduyla çıkış
yapan korunan `always`/`unless-stopped` konteynerler, bir kardeş konteyner iki
dakika içinde yeniden başladığında otomatik olarak kurtarılır ve yeniden
yüklenen bir checkout ağ geçidi, bağlanan ağaçlarını ve Lua baytlarını yedek
worker'lara karşı doğrular (eski arka uçlarla köprü kurmak için
`omnitron stack revalidate --checkout-restart` veya `xec update revalidate`
kullanın).

## Uzlaştırma döngüsü {#reconcile-loop}

Daemon içinde periyodik bir uzlaştırıcı (reconciler) çalışır:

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
yığınını başlatmak mevcut altyapı bildirimini tekrar çözümler. Yerel yönetici ve
alıcı düğüm bu planı aynı sağlama (provisioning) yolu üzerinden uygular. Mevcut bir
gözlemci (observer) yeniden kullanılır; ilk bildirimi kalıcı bir önbellek değildir.
Halihazırda çalışan bir yığını başlatmak idempotent kalır ve yapılandırma değişikliklerini
dağıtmaz.

Değişen bir imaj, ortam değişkeni, bağlama (mount), komut veya yerel sağlık denetimi
normal spesifikasyon uzlaştırmasından geçer. Yalnızca etkilenen konteynerler yeniden
oluşturulur; değişmeyen servisler yerel kimliklerini korur. Adlandırılmış birimler
(named volumes) yerinde kalır. Veritabanı veya bucket kurulumunun değiştirilmesi,
konteyner spesifikasyonu değişmese bile önceki hazırlık (readiness) sonucunu geçersiz
kılar ve zorunlu kurulumun yeniden başarılı olması gerekir. Konteyner değiştirme işlemi
etkilenen servisi kesintiye uğratabilir: değişmiş bir bildirimi uygulamadan önce bu
kesintiyi planlayın ve veri/şema uyumluluğunu doğrulayın.

Önceki tanım değiştirilmeden önce adayın tamamı çözümlenir. Önceki sağlık taramaları,
yerel uzlaştırma ve uç nokta temizliği önce boşaltılır (drain). Eşzamanlı sağlama,
durdurma, sahiplik yenileme veya arka uç devri (handoff), aynı yığın için çakışan bir
işlemi sessizce onaylayamaz. Başarısız bir yeniden deneme, tanılama ve yeniden deneme
için gözlemciyi ve kabul edilen istenen durumu korur. Geçersiz çözümleme önceki tanımı
bozulmadan bırakır.

Bir bildirimi kaldırmak gözlemcisini serbest bırakır; ilgili konteyneri veya verilerini
**silmez**. Açık kaldırma işlemi, yığına ait kaynaklar için hâlâ olağan gözden geçirilmiş
durdurma yolunu gerektirir. Yalnızca izlemeye yönelik sahiplik yenilemesi de ayrı kalır:
korunan bir konteynerin spesifikasyonunu değiştiremez.

Yerel yeniden yapılandırmayı, idempotent yeniden denemeyi ve korunan bir birim
işaretçisiyle (volume sentinel) gözden geçirilmiş durdurma/başlatmayı sınamak için
derleme sonrasında `apps/omnitron` içinden
`node test/runtime/stack-infrastructure-reconfiguration.mjs dist receipt.json` komutunu
çalıştırın. Test düzeneği önbelleğe alınmış `alpine:3.24` imajından iki izole
konteyner kullanır, hiçbir port yayımlamaz ve doğrulama sonrasında yalnızca kendi
konteynerlerini ve geçici birimini kaldırır.

### Durdurduğunuz bir konteyner geri gelir {#a-container-you-stopped-comes-back}

Operatörlerin ilk karşılaştığı durum budur ve başka bir şeyle karıştırılması kolaydır.
**Bildirilmiş ancak çalışmayan bir servis bir tik içinde yeniden başlatılır** —
durdurduktan en fazla 30 saniye sonra `docker stop` geri alınmış gibi görünür. Daemon
`Service not running — auto-restarting` günlüğünü kaydeder.

Altyapıya karşı bir kesintiyi yeniden üretmeye çalışmadan önce bunu bilmekte fayda
var: `docker stop sample-dev-redis`, servisi kapalı tutmak yerine yalnızca bir sonraki
uzlaştırma tikine kadar sürer. Konteynerin kendi `RestartCount` değeri `0` olarak
kalır — bunu Docker yapmamıştır — buna karşın `StartedAt` ileri gider; bunu bir
Docker yeniden başlatma politikasından bu şekilde ayırt edersiniz. Bir servisi kapalı
tutmak için onu `omnitron infra down` ile durdurun (bu, uzlaştırıcının düzelttiği
bir sapma değil, bildirilmiş bir niyettir) veya daemon'ın yönetmediği tek kullanımlık
bir konteyner çalıştırın.

### Denemeyi ne zaman bırakır {#when-it-stops-trying}

Başarısız bir yeniden başlatma üstel geri çekilmeye (exponential backoff) girer:
30 saniyeden başlar ve 15 dakikalık tavana kadar iki katına çıkar. Çalışan
**sağlıksız (unhealthy)** bir konteynerin kurtarılması da aynı gecikmeyi kullanır ve
yeni konteyneri henüz sağlıklı hale gelmemiş başarılı bir oluşturma da dahil olmak üzere
her yeniden oluşturma girişimini sayar. `starting`, bilinmeyen sağlık durumu ve başarılı
bir oluşturma çağrısı kurtarma sağlamış sayılmaz. Zorunlu kurulumda başarısızlık olmadan
`healthy` olarak gözlemlenen (veya yerel prob bildirmeyen) çalışan bir konteyner
gecikmeyi sıfırlar. Geri çekilme durumu daemon'ın tanılama günlüğünde görünür kalır.

Sağlıksız durumdan kurtarma için aşağıdakilerin tümü gerekir:

- Aynı tam konteyner kimliği ve `StartedAt` için tamamlanmış ve başarısız olmuş
  farklı Docker probları; önbelleğe alınmış tek bir sonucu yeniden okumak başka bir
  başarısızlık olarak sayılmaz.
- Söz konusu sağlıksız örneğin ilk geçerli gözleminden bu yana en az 60 saniye geçmiş
  olması ve bu sürenin sonunda veya sonrasında yeni bir başarısızlık görülmesi.
- 60 saniyeden eski olmayan, gelecek tarihli veya mevcut konteyner başlangıcından
  önceki bir tarihe ait olmayan son bir prob. Eksik veya geçersiz yerel kanıt,
  konteyneri yerinde bırakır ve kurtarmanın neden beklediğini günlüğe kaydeder.
- Süresi dolmuş bir yeniden deneme gecikmesi ve kaldırmadan hemen önce yapılan güncel
  bir yerel inceleme. İyileşmiş, yeniden başlatılmış veya değiştirilmiş bir konteyner
  bu kararı iptal eder.

Docker'ın kendi `restarting` durumu kendi yerel yeniden başlatma politikasına bırakılır.
Otomatik sağlık kurtarma ve olağan sağlama işlemleri aynı konteyner bazlı değişiklik
kilidini (mutation lock) kullanır ve izleme sahipliği devredilmeden önce her ikisi de
boşaltılır. Yalnızca eşleşen Omnitron tahsis etiketlerine sahip tam yerel kimlik
kaldırılabilir. Prob komut çıktısı `healthCheck` dışındadır; meta veriler yalnızca
tamamlanma zamanını ve çıkış kodunu içerir, böylece komut çıktısı bu tanılama alanı
üzerinden sızamaz.

Arka uç devri (handoff), yerel başarısızlık kanıtlarını ve yeniden deneme gecikmelerini
korur. Daha eski bir anlık görüntüyü içe aktarmak yeni bir doğrulama penceresi
başlatır: geçmiş yoklama sayıları farklı başarısızlıkları kanıtlayamaz. Daha eski bir
arka uca geri dönüş (rollback) o sürümün kurtarma politikasını geri yükler; daha yeni
güvenlik garantilerini korumaz.

Docker'ın gerçek prob zaman damgalarını ve geçen ek süreyi doğrulamak için derleme
sonrasında `apps/omnitron` içinden `node test/runtime/native-health-recovery.mjs dist`
komutunu çalıştırın. 0.25 CPU, 32 MiB bellek ile ağ, port veya birim olmadan tek bir
tek kullanımlık konteynerde önbelleğe alınmış bir `alpine:3.24` imajı kullanır. En az
60 saniye boyunca gerçek başarısızlığı ve kurtarmayı gözlemler, ardından yalnızca kendi
konteynerini kaldırır.

## Hayalet uç nokta temizleyicisi {#phantom-endpoint-janitor}

Çöken veya kaldırılan uygulamalar durum deposunda (state store) bayat ortam
enjeksiyonları bırakır. Hayalet temizleyici (phantom janitor) bunları süpürür:

- Yalnızca kaldırılmış uygulamalar tarafından referans verilen uç noktalar → hayalet
  (phantom) olarak işaretlenir.
- Saklama penceresinden daha eski hayalet uç noktalar durum deposundan silinir.
- Açıkça istenmedikçe altta yatan Docker konteynerleri kaldırılmaz (operatör
  verileri saklamak isteyebilir).

## Altyapıda gizli veriler {#secrets-in-infrastructure}

Her servis için `secrets` üzerinden bildirilir:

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

`:` işaretinden önceki dize şablonlarda kullanılan mantıksal addır; `{ secret: 'X' }`
ise daemon'ın şifrelenmiş gizli veri deposundaki (`omnitron secret set X ...`) bir
anahtara karşılık gelir. Gizli veriler **enjeksiyon zamanında** çözümlenir — asla
diske yazılmaz.

## Servis başına sağlık denetimleri {#health-checks-per-service}

Bir sağlık denetimi, iç içe prob bloklarından oluşan bir küme değil, ayrıştırılmış
tek bir `{ type, target }` çiftidir:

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

Dört prob türü vardır — `http`, `tcp`, `command` ve `jsonrpc` (JSON-RPC 2.0
daemon'ları ve RPC düğümleri için). Altyapı geçidi, bağımlı uygulamalar için başlatma
geçidini ne zaman açacağına karar vermek üzere bunları kullanır.

### Sınırlandırılmış JSON-RPC probları ve özel prob hesapları {#bounded-jsonrpc-probes}

`boundedProbe: true` seçeneğini etkinleştirmediğiniz sürece JSON-RPC sağlık denetimleri
mevcut `CMD-SHELL` komutunu ve `containerSpecHash` değerini korur (açık bir
`docker.healthCheck` her zaman önceliklidir). `boundedProbe` değerini açıp kapatmak
değişmez Docker sağlık denetimini değiştirir ve her iki yönde de gözden geçirilmiş
konteyner değişimi gerektirir (`--infrastructure preserve` spesifikasyon
uyuşmazlıklarını reddeder):

- **Bütçelenmiş zaman aşımları ve güvenli `curl` bayrakları:** Dış Docker
  `timeout >= 2ms` değerini gerektirir (varsayılan `'10s'`). Omnitron toplam aktarım
  süresini Docker zaman aşımının %80'i, bağlantı zaman aşımını ise bunun yarısı ve en
  fazla `2s` (min `1ms`; ör. `10s` → `2s` bağlantı, `8s` `--max-time`) olarak bütçeler
  ve `curl -q -sf --globoff --noproxy '*'` komutunu çalıştırır (`.curlrc`, vekil
  sunucular ve URL globbing devre dışı bırakılır). `requireResult` olmadan, dış kabuğu
  `exec curl ... --output /dev/null` ile değiştirir.
- **Katı JSON-RPC 2.0 doğrulaması (`requireResult: true`):** Konteyner içinde
  `boundedProbe: true`, `curl` 8.4+ ve `jq` gerektirir. Yanıt boyutunu
  `--max-filesize 65536` (64 KiB) ile sınırlar ve curl çıkış kodunun `0`, HTTP
  durumunun `200` ve yanıtın tek bir JSON-RPC 2.0 nesnesi olduğunu (`jsonrpc == "2.0"`,
  `id == "health"`, `error` alanı yok, `has("result")`, `.result != null` — `false` ve
  `0` geçerlidir — ve sonlu sayılar) doğrular. `jq` eksikse prob başarısız olur; prob
  çıktısının sızmaması için gövde ve ayrıştırma hataları atılır.
- **Katı akış profili (`resultProfile: 'strict-v1'`):** `boundedProbe: true`,
  `requireResult: true`, dış Docker `timeout >= 1s`, POSIX `/bin/sh`, `curl` 8.4+,
  `jq` 1.7+ (`--stream`), GNU coreutils `timeout` (`--foreground` olmadan süreç grubu
  sinyallemesi) ve sonlanan alt süreçleri toplayan bir konteyner init'i gerektiren
  isteğe bağlı sıkılaştırma profilidir. `curl` Docker zaman aşımının %70'ini alır
  (`--max-filesize 65536`), %80'deki bağımsız bir `LC_ALL=C timeout --signal=KILL`
  gözlemcisi (watchdog) tüm süreç grubunu (takılmış bir `jq` ayrıştırıcısı dahil)
  sonlandırır ve `jq -ne --stream`, `jq` bunları birleştirmeden önce yinelenen üst düzey
  zarf alanlarını (kaçışlı yazımlar ve ayrık nesne değerleri dahil), `> 64` iç içe
  geçme derinliğini ve sonlu olmayan/NaN sayıları reddeder. `resultProfile`
  belirtilmezse mevcut üretilen komutlar bayt bayt korunur.
- **Kasadan sağlanan prob kimlik bilgileri (`probeNetrcFile` / `probeNetrcAuth` / `internalProbeAuth`):**
  Kimlik bilgilerini
  [`omnitron secret sync-probe-netrc <name> --key <key>`](./cli.md#secrets-encrypted-at-rest)
  ile sağlayın veya döndürün; bu komut
  `$OMNITRON_HOME/probe-netrc/<name>/health.netrc` dosyasını yazar (`0700` dizininde
  `0600` izniyle). `docker.volumes` içinde **üst dizini** salt okunur olarak bağlayın
  (`readonly: true`, asla doğrudan dosya bağlaması yapmayın; bu, atomik döndürmeler
  boyunca eski inode'u sabitler), ardından `probeNetrcFile: "<mountTarget>/health.netrc"`,
  `probeNetrcAuth: "basic" | "digest"`, `boundedProbe: true` ayarlayın ve satır içi
  `auth` alanını yazmayın. İzole servis gruplarında
  `internalProbeAuth: 'basic' | 'digest'` yığın geçersiz kılmasını ayarlamak otomatik
  olarak `boundedProbe: true`, `requireResult: true`, `resultProfile: 'strict-v1'` ve
  `/run/probe/health.netrc` konumuna bağlanan özel bir salt okunur `probe-netrc` birimi
  zorunlu kılar (konteyner oluşturulduktan sonra sabitlenmiş yerel `health.netrc`
  inode'undan doldurulur, kimlik bilgileri özetlere veya makbuzlara yazılmaz; satır içi
  `jsonrpc.auth` yasaktır). Çerezle kimlik doğrulaması yapan daemon'lar özel bir
  `command` veya `docker.healthCheck` gerektirir.

## API ağ geçidi entegrasyonu {#api-gateway-integration}

`gateway` yapılandırıldığında (ön ayarlı veya özel), Omnitron sizin `configDir`
dizininizden ve otomatik üretilen upstream haritalarından (`gateway-render.ts` ve
`presets/gateway-openresty.ts` tarafından işlenir) bir OpenResty yapılandırması
oluşturur.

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
yapılandırmasının değişmeyeceği anlamına gelir — üretilen upstream haritası her zaman
mevcut konumu işaret eder. Yerel Unix alan soketlerine (Unix domain sockets)
yönlendirme yaparken `GATEWAY_UPSTREAM_TRANSPORT=unix` ayarlayın; Omnitron koşullu
ana bilgisayar TCP güvenlik duvarı kurallarını yalnızca TCP upstream'leri gerektirdiğinde
açar.

## Ana makine sahipli genel ingress {#host-owned-public-ingress}

Çok kiracılı üretim Linux ana makinelerinde `OmnitronInfra`, uygulama yığınlarından ve daemon yeniden başlatmalarından bağımsız olarak tek bir genel OpenResty konteynerine sahip olur. Özel `omnitron.host-ingress.*` etiketleri taşır ve yığın kapatmalarının ya da olağan `infra down` işlemlerinin onu asla seçmemesi için `omnitron.managed`, proje ve yığın etiketlerini kasıtlı olarak içermez. Durum ve özel değişmez sertifika anlık görüntüleri `~/.omnitron/host-ingress` dizininde bulunur (kısıtlayıcı izinlerle yedekleyin); yayımlama işlemi `@sha256:...` özetiyle sabitlenmiş bir imaja karşı `--pull never`, bir Linux `flock` kilidi ve sınırlandırılmış konteyner limitleri (`1` çalışan, `1` CPU, `256 MiB` RAM, `64` PID, `64 MiB` tmpfs) kullanır.

Ana makineyi bir kez yapılandırın (ayarlar yapılandırmadan sonra değişmezdir; denetim dinleyicisi yalnızca `127.0.0.1` adresine bağlanır):

```bash
omnitron --json infra ingress configure host.json
```

`host.json`; `image` (`openresty/openresty@sha256:...`), `httpPort`,
`httpsPort`, `controlPort`, `certificateRoot` ve `proxyPolicy`
(`{ "mode": "cloudflare-only", "trustedCidrs": [...], "allowLoopbackProbes": false }`
veya `{ "mode": "direct", "trustedCidrs": [] }`) alanlarını belirtir. Bilinmeyen HTTP ana makineleri ve bilinmeyen TLS SNI istekleri reddedilir.

Uygulamalar, tam `(project, stack, app)` sahip demetiyle anahtarlanan karşılaştır-ve-değiştir (compare-and-swap) nesilleri üzerinden rotalar yayımlar (`expectedGeneration: null` yalnızca ilk yayımlamada kullanılır; upstream hedefleri yalnızca doğrudan `127.0.0.1` veya `::1` ile sınırlandırılmıştır; `maxBodyBytes` varsayılan olarak `16 MiB` değerindedir ve `1–128 MiB` sınırları içindedir):

| Komut | Etki |
| ----- | ---- |
| `omnitron --json infra ingress status` | Salt okunur durum: `generation`, `observedGeneration`, `applications`, `ownerRevisions`, `recoveryPending` |
| `omnitron --json infra ingress check <manifest>` | Salt okunur kabul denetimi (sahiplik, ayrılmış portlar, şema, sertifika SAN/anahtar eşleşmesi; `nativeConfigValidated: false` bildirir) |
| `omnitron --json infra ingress validate <manifest>` | `current` bağlantısını değiştirmeden değişmez hazırlama + gerçek `nginx -t` (`nativeConfigValidated: true`, `ownerRevision` döndürür) |
| `omnitron --json infra ingress apply <manifest>` | Atomik sembolik bağ yayımlama + geri döngü (loopback) nesil onayı (`preparedOwnerRevision` ve ilk eski `takeover` geçişini destekler) |
| `omnitron --json infra ingress remove <manifest>` | Diğer kiracıları koruyarak tek bir `(project, stack, app)` sahibini kaldırır |
| `omnitron --json infra ingress restore <manifest>` | Diğer kiracıları etkilemeden, `expectedGeneration` + `expectedOwnerRevision` ile korunan tek bir sahibi `fromGeneration` sürümüne geri alır |
| `omnitron --json infra ingress rollback-takeover <manifest>` | İkinci bir kiracı katılmadan önce ilk sıra-1 (sequence-1) eski kaynak devrini geri alır |
| `omnitron --json infra ingress recover` | Bir çökmeden sonra kesintiye uğramış bir yayımlama veya devralma günlüğünü tamamlar ya da geri alır |

Bir dağıtım sırasında diğer kiracıları rahatsız etmeden tek bir kiracıyı bakım moduna almak için alan adlarını, TLS ayarlarını ve `reservedPorts` değerlerini koruyun ve konumlarını `[{ "path": "/", "deny": 503 }]` ile değiştirin (`503`, `Retry-After: 60`, `Cache-Control: no-store` sunar). Uygulama sahipli bir ana makine ağı (host-network) kaynağından ilk geçiş için, ilk `validate`/`apply` işleminde bir `takeover` tanımlayıcısı (`containerId`, `containerName`, `expectedLabels` ve sabitlenmiş yaprak DER `certificateSha256` yoklaması) sağlayın; `stack start --infrastructure preserve --dry-run`, doğrulanan önceki örneği `retainedIngress` altında izler. Tam bir `stack stop` artık rotaları geri çekildikten sonra özgün projeyi kaldırmayı tamamlayabilir; tamamlanmamış bir durdurma sırasında otomatik yeniden oluşturmayı engellerken sonraki sunum neslini, etkin ana makine vekilini ve emekliye ayrılmış önceki kimliği doğrular. Bkz. [HOST-INGRESS.md](https://github.com/omnitron-dev/omni/blob/v0.4.49/apps/omnitron/HOST-INGRESS.md).

## Depolama kökleri ve toplu rezervasyonlar {#storage-roots-and-batch-reservations}

Yerel birimleri veya MinIO nesne depolamasını büyüten uzun süreli işler, boş disk alanı için yarışmak yerine denetleyici sahipli SQLite rezervasyonları üzerinden kapasite eşgüdümü sağlayabilir. VM imajları, destekleyici depolama ve geçici (scratch) dizinler için örneğe özel dosya sistemi kimliklerini (`device` + `inode`) `omnitron storage roots [--vm <path>] [--backing <path>] [--scratch <path>] [--native] (--check | --review <digest>)` komutuyla kaydedin (başlangıç değerleri `OMNITRON_STORAGE_VM_ROOT`, `OMNITRON_STORAGE_BACKING_ROOT` ve `OMNITRON_STORAGE_SCRATCH_ROOT` üzerinden beslenebilir; `SavedDaemonConfig.storageRoots` altında kalıcı olarak saklanır ve RPC daemon ayarlarında asla dışa açılmaz). Sanal depolama kökleri yapılandırılmış yönetilen bir ana daemon üzerinde, aynı kökler [denetleyici metrik rezervi korumasını](./observability.md#metric-persistence-and-confirmation) da etkinleştirir.

Üç genel alt yol; paylaşılan kabul, bütçe ve güvenilir çalışan ekleme yardımcılarını dışa açar:

- **`@omnitron-dev/omnitron/storage-batch`** (`runStorageBatch`,
  `bindStorageJob`, `openStorageJournal`, `readStorageHeadroom`,
  `storageTopology`, `storageSuccessor`, `StorageJournalFullError` ile `StorageHeadroom`, `StoragePeak`, `StoragePeakHeadroom`,
  `StorageDeclineGuard`, `StorageDeclineGuardRequest`, `StorageDeclineRelease`,
  `StorageUnapprovedDecline`, `StorageDeclineOptions`, `StorageRecoveryOptions`,
  `StorageJobKey`, `StorageRecovery`, `StorageObligation` tipleri) — paylaşılan cihazlar, bağlama noktası (mount) başına sınırlar ve VM/destekleyici/geçici kökler genelinde tepe büyümeyi rezerve eder (`minio-data` üzerinde `2x` büyümeyi hesaba katarak), her toplu işi güncel bir gözleme karşı gönderir (`OmnitronInfra.observeStorage`, `storageStatus`,
  `guardStorageDecline`, `reserveStorage`, `submitStorage`, `settleStorage`)
  ve denetleyici yeniden başlatmaları boyunca bekleyen biletleri korur. `submitStorage`/`settleStorage` üzerinde birebir derin bilet eşitliği (`isDeepStrictEqual`), gönderim öncesinde **her** etkin tutmanın eksiksiz yeniden denetlenmesini (güncel gözlem çalışırken herhangi bir tutma değişmişse başarısız olur) ve kapasiteyi serbest bırakmadan önce geçerli sahip ile topolojiyle eşleşen yazma sonrası güncel bir gözlemi (`settleStorage({ ticket, outcome, snapshot })`) zorunlu kılmak için `StorageBatch` üzerinde `observedSettlement: true` geçirin (eski bir denetleyici döndürülen kira üzerinde `observedSettlement: true` alanını atlarsa `runStorageBatch`, korumasız bir yazmaya geri dönmek yerine gönderilmemiş rezervasyonu iptal eder ve `{ state: 'reconcile', batch }` döndürür). Envanteri yenilemeden veya alan rezerve etmeden, kabul ile tamamen aynı havuz bütçe modelini kullanarak edilgen, sahip denetimli temel boş alanı (`StorageHeadroom`) ya da birleşik planlanan-tepe boş alanını (`StoragePeakHeadroom`; `requiredBytes`, `deficitBytes` ve `fitsPeak` dahil) hesaplamak için `readStorageHeadroom(authority, policy, observation)` çağırın (isteğe bağlı olarak 4. argüman `peak: StoragePeak` geçirerek); (`storageStatus({ ...scope, headroom: snapshotId })`, `StorageStatus.headroom` değerini sahip tarafından tutulan anlık görüntüye ve canlı tutma temeline bağlar). Örnek geçişleri boyunca topoloji anahtarlarını incelemek ve daha yeni yürütme dönemlerini doğrulamak için `storageTopology(snapshot)` ve `storageSuccessor(previous, successor)` kullanın. Sürümlenmiş toplu işler, `reserveStorage` üzerinde 64-hex `jobVersion` ve `withdrawalDigest` gönderir (`withdrawalDigest` ayarlandığında `snapshot.readyDecline === true` gerektirir) ve talep etmeden/yürütmeden veya kapatmadan önce hem `reserveStorage` hem de `submitStorage` sonrasında `storageStatus` üzerinden `outstandingVersionDigest`, `withdrawalDigest` ve `outstandingTopology` alanlarını doğrular; `withdrawalDigest` ayarlandığında, kapasite retleri (`insufficient` / `expired` dahil `paused_capacity`), döndürülen kira üzerinde `observedSettlement: true` eksikliği veya gönderim öncesi bilet süresi dolumu, `declineReady` geri çekilmeyi doğrulayıp revizyonu ilerletene kadar rezervasyonu korur ve `{ state: 'reconcile', batch }` döndürür.
  Çalışma zamanı yeniden başlatma hazırlığı, geri alma beklemesi veya arka uç devri öncesinde `OmnitronDaemon`, `StorageAdmission.assertDrained()` çağrısı yapar ve herhangi bir depolama tutması veya etkin düşüş koruması (decline guard) kapatılmadan kaldığı sürece devri reddeder. Kayıp bir yanıttan sonra, yeniden kapatmadan veya göndermeden önce `OmnitronInfra.storageStatus` üzerinden uzlaştırma yapın.
- **`@omnitron-dev/omnitron/runtime-space`** (`runtimeReserveBytes`,
  `minioHeadroom`, `storageMargin`, `RuntimeCopyRefused`) — dosya sistemi başına rezervi (1–8 GiB aralığına kırpılmış 1/64 kapasite) ve MinIO yazma boş alanını (boyutu bilinmeyen parçalar için %1 taban artı 1 GiB veya boyutu bilinen parçalar için `2x`) hesaplar ve yedek denetimleri bir kopya oluşturmadan önce ret verdiğinde `omnitron --json backend install` tarafından yayılan `RuntimeCopyRefused` (`kind: 'runtime-copy-refused'`) hatasını dışa açar. Console **Containers → Check space** ve `omnitron doctor --volumes-only` aynı payları okur.
- **`@omnitron-dev/omnitron/storage-bootstrap`** (`startStorageBootstrap`,
  `StorageBootstrapOptions<Approval>`, `StorageExecutor<Approval>`) — mevcut bir çalışana katılmadan ya da çalışan dışa aktarımlarından veya yapılandırmadan yürütücüler keşfetmeden, güvenilir sahip sürecinin içinde **yeni** ve adanmış tek örnekli kurulu bir `BootstrapProcess` başlatır ve kurulu Titan örneğine tek talepli (single-claim) bir `StorageExecutor` bağlar. Katı bir 9 anahtarlı seçenek nesnesini doğrular (özgün etkin giriş olarak `bootstrapPath`, `processName`, sürüm takma adı `defineSystem().name` değerinden farklı olduğunda isteğe bağlı `definitionName`, tam `root` yapıcısı, `entry.mode === 'bootstrap'` ile canlı doğrulanmış `InstalledRuntimeContext`, tek talepli `executor`, nullish olmayan `approval`, isteğe bağlı `recoveryId` ve her başlangıç sınırında çağrılan bir `current()` canlılık/kira denetimi). Bekleme (standby), `requestOnly`, `activation: 'after-ready'`, `portOffset`, `bundledModulePath`, çok örnekli havuzları veya eksik `afterCreate` kancasını reddeder. `afterCreate(app, ModuleClass)` öncesinde `executor.prepareAttachment(app, root, approval, recoveryId)` çalıştırır, `{ staged: true }` olduğunda her zaman `finally` içinde `cancel()` çağırır ve `attached` değerini bekler, yürütücüyü yalnızca doğrulanmış `attached === true` durumunda açık tutar ve ret, hata ya da `shutdown()` sırasında idempotent tek kapatmalı temizliği garanti eder.

### Güvenilir depolama işleri ve sınırlı yerel günlük {#trusted-storage-jobs}

Worker çökmelerinden çift yürütme yapmadan veya ayrılan kapasiteyi vaktinden önce serbest bırakmadan sağ çıkması gereken güvenilir zamanlayıcılar için `openStorageJournal` ile `bindStorageJob`'ı eşleştirin (bkz.
[storage-jobs.md](https://github.com/omnitron-dev/omni/blob/v0.4.49/apps/omnitron/docs/storage-jobs.md)):

- **İlke sabitleme (`StorageJobPolicy`) ve kapsam ön kontrolü (`doctor --storage-job`)**:
  `project`, `stack`, `job`, `expectedOwner`, en fazla `32` benzersiz
  `(service, role)` hedefi (`role` değeri `'postgres-data' | 'postgres-wal' |
  'minio-data'` içinde, 64-hex `containerId`, `startedAt`, mutlak `mount`, pozitif
  `maxBytes`) ve isteğe bağlı `maxScratchBytes` değerlerini sabitler. Herhangi bir `'postgres-data'` sabitlemesi,
  aynı `service` için eşleşen bir `'postgres-wal'` sabitlemesi gerektirir (ve tersi de geçerlidir). Alan ayırmadan veya yazma işlemi göndermeden
  tek bir `OmnitronInfra.observeStorage()` çağrısına karşı ilke kapsamını doğrulamak için
  `omnitron --json doctor --storage-job <policy.json>` (`<= 128 KiB`, çağıranın sahip olduğu,
  bağlantı veya grup/genel yazma izni olmayan; `--compare-volumes` ile karşılıklı dışlayıcı)
  komutunu çalıştırın (1 tabanlı hedef sıra numaralarıyla `data.jobCoverage`, `'scratch'`,
  `writeVerified: false` ve eksik kapsam durumunda `infra.storage-job` bulgusu).
- **Çalışma zamanı ve dosya sistemi değişmezleri (`openStorageJournal`)**:
  `node:sqlite` modülünü tembel olarak yükler ve **`enableDefensive` ve `StatementSync.prototype.iterate` özelliklerine sahip
  POSIX + `node:sqlite`** gerektirir (test edilen temel sürüm:
  **Node.js 24.13.0**). Günlük yolu, `process.getuid()` sahibindeki `0700` izinli bir dizin içinde
  sembolik bağlantı içermeyen kanonik bir yol olmalı; `0600` izinli
  tek bağlantılı bir dosya (`umask 077` önerilir) ve SQLite dışında saklanan (`close()` sırasında sıfırlanan)
  kararlı bir 32 baytlık `integrityKey` bulunmalıdır. Sağlama sırasında
  **bir kez** `create: true` geçin ve normal başlatmalarda bunu belirtmeyin.
  Tüm meta veriler ve yuva başına kayıtlar sabit genişlikte doldurulur ve HMAC-SHA256 ile
  mühürlenir; böylece sonlandırıcı güncellemeler kapasite sınırında veritabanını asla büyütmez ve
  diskte düz metin iş kimlikleri, sahipler, bağlama noktaları (mount) veya özetler (hash) yer almaz.
- **Sınırlı kapasite (`StorageJournalFullError`)**: `maxEntries` varsayılan olarak
  `1024` yaşam boyu kimliktir (uzlaşılmış ve geri alınmış girdiler dahil).
  `store.capacity()` şu alanları raporlar: `{ limit, used, remaining, maxDatabaseBytes,
  settlementReserveBytes, quotaBytes }` — `maxEntries = 1024` iken
  `maxDatabaseBytes` değeri `8.25 MiB` (`(maxEntries + 32) * 8192`),
  `settlementReserveBytes` değeri `17.5 MiB` (`2 * maxDatabaseBytes + 1 MiB`) ve
  `quotaBytes` değeri `25.75 MiB` olur. Kimlik bütçesinin veya dosya sistemi kotasının tükenmesi
  `StorageJournalFullError` (`code: 'STORAGE_JOURNAL_FULL'`,
  `reason: 'limit' | 'storage'`) hatasını fırlatır.
- **Yürütme, geri çekme ve çitleme (fenced) kurtarma**: `store.approve(approval)` çağrısını
  yalnızca daha önce görülmemiş yetkilendirilmiş bir işlem için yapın, döndürülen
  `StorageJobKey` değerini kalıcı hale getirin ve `jobs.run(key.id)`'yi çalıştırın. `run(id)`
  `observedSettlement: true` kullanır, yürütmeden önce mevcut sahibi, kalıcı hale getirilmiş iş sürümünü,
  geri çekme kanıtını ve depolama topolojisini doğrular ve belirsiz herhangi bir sonuçta
  `{ state: 'reconcile', batch }` döndürür. Bir yeniden başlatmadan sonra
  günlüğü `create: true` olmadan yeniden açın,
  `store.matchesApproval(reconstructed, savedKey)` ile doğrulayın ve
  `jobs.reconcile(savedKey.id)` çağrısı yapın — `reconcile` asla yeni iş ayırmaz, göndermez veya
  yürütmez ve asla `approve()` çağırmaz.
  - **`StorageApproval.evidence` ve salt okunur yükümlülük/talep araması**: onayları
    `'storage-job/2'` şemasına bağlamak için isteğe bağlı `evidence: { proofSha256, review }` (her ikisi de küçük harfli 64-hex SHA-256)
    ekleyin (`+192` ayrılmış yuva baytı,
    `matchesApproval` içinde birebir gereklidir; eski onaylar
    `'storage-job/1'` olarak kalır). İşlem yayımlamadan, talep etmeden, göndermeden veya uzlaştırmadan çözümlenmemiş kanıtlı bir
    `StorageObligation` nesnesini (süresi dolmuş ancak bekleyen rezervasyonlar dahil) incelemek için `store.readObligation(id, authority)` (`authority`:
    `storageStatus` + `observeStorage`) kullanın;
    sahip bileti kapattıktan sonra bile yerel bir `{ deadlineMs, dispatched }` anlık görüntüsü için `store.readClaim(key,
    approval)` kullanın (süre dolumu hiçbir zaman bir talebi silmez ve her iki değer de
    uygulama kesinleştirmesini (commit) kanıtlamaz).
  - **Onay öncesi ret korumaları (`OmnitronInfra.guardStorageDecline` ve `TrustedJournal.declineUnapproved`):**
    `approve()` kesinleştirilmeden önce bir adayı reddederken,
    `guardStorageDecline` (`StorageDeclineGuard`,
    `attemptId`, `guardId`, `owner`, `revision`, `versionDigest`,
    `topology` ve SHA-256 `guardBinding` ile bağlı) aracılığıyla kalıcı bir ad alanı dışlaması edinin; bu,
    `result: 'declined-unapproved' | 'approval-won'` ve `receiptDigest` ile serbest bırakılana (veya
    `recovery: { successor, fenceDigest }` altında geri alınana) kadar `reserve`, `submit`,
    `declineReady` ve sahip devrini engeller. Yerel günlükte
    `store.unapprovedKey(input)`, `store.declineUnapproved(input)`
    (`approve()` ile atomik olarak yarışmak üzere aynı günlük yuvasına sonlandırıcı `'storage-job/declined-unapproved/1'` yazar)
    ve `store.readUnapprovedDecline(input)` kaybolan yanıtlar arasında onay öncesi retleri
    kaydeder ve onaylar.
  - **`store.declineReady(options: StorageDeclineOptions)`**: talep edilmemiş bir `'ready'` girdisini
    atomik olarak `'withdrawn'` (`StorageJobEntry['state']`) durumuna geçirir,
    `storageStatus({ ...scope, declineId })` (`declineCheck: { id, released, sampledAfterMs }`) kontrolünü yapar,
    geri çekme gözleminin `measuredAt` değerinin `sampledAfterMs` değerinden kesinlikle büyük olmasını (sahip saati)
    gerektirir, önceki herhangi bir `approval-won` korumasını
    `release?: Readonly<StorageDeclineRelease>` aracılığıyla bağlar,
    `settleStorage({ outcome: 'declined-ready', key, proof, snapshot, submitted, release?, ticket? })` gönderir ve
    yalnızca denetleyicinin uygulama makbuzu olmadan `revision + 1` noktasında `declined` kaydettiğini
    doğruladıktan sonra `true` döndürür (`StorageJobJournal.withdrawalDigest?`
    kanıt özetini sağlar). Eksik bir onay bildirimi yükümlülüğü açık tutar.
  - **`store.recoverCommitted(options: StorageRecoveryOptions)`**: kesinlikle daha yeni bir
    `successor` yürütme izni (daha yüksek dönem ve özdeş kök ilke özeti) altında
    beklenmedik bir sahip kaybından sonra kanıtlanmış biçimde kesinleştirilmiş (committed), süresi dolmuş, gönderilmiş,
    sürümlenmiş bir iş için acil durum tek denemelik uzlaştırma sağlar.
    `readFence(key)` çağrısının bir `StorageRecovery`
    (`outcome: 'committed'`, `successor`, 64-hex `fenceDigest`) döndürmesini, `successor` altında
    bilet süresi dolduktan sonra iki taze gözlemi ve değişmemiş depolama
    topolojisini gerektirir; defterde kalıcı bir `minimumEpoch` tabanı kaydeder.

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
yerel Unix soketi üzerinden çift taraflı Ed25519 + X25519 ECDH-ES/A256GCM mühürleme kullanan
açık bir emanetçi (custodian) protokolü olarak çalışır:

| Komut | Etki |
| ------- | ------ |
| `omnitron retained-bindings identity` | Çift taraflı mühürleme için emanetçi açık anahtar kimliğini yazdırır |
| `omnitron retained-bindings approve <ticket> --expect <sha> --declaration <file> [--comparison <file>] [--options <file>]` | İncelenmiş bir eski bağlama biletini tam bildirim özetine karşı onaylar |
| `omnitron retained-bindings apply <id> --expect <sha> (--source-approval <file> \| --capsule <file>) --out <new-file>` | Onaylanmış bir bağlama kapsülünü mühürler veya yeni bir çıktı dosyasına uygular |
| `omnitron retained-bindings revoke <id> --expect <sha>` | Daha önce onaylanmış bir bağlama biletini iptal eder |

## CLI yüzeyi {#cli-surface}

| Komut | Etki |
| ------- | ------ |
| `omnitron infra up` | Tüm altyapıyı sağlar |
| `omnitron infra down` | Sahiplenilmiş bağımsız kapsayıcıları gözlemlenen Docker kimliklerine göre durdurur ve kaldırır. Birimleri (volume) korunur. Eski `--volumes` bayrağı hata döndürür. |
| `omnitron infra status [--stack <project>/<stack>]` (`ps`) | Yerel ana makine envanteri veya seçilen yığının gözlemlenen kapsayıcıları ve kurulumu |
| `omnitron infra logs [service] [-f] [-n N]` | Kapsayıcı günlüklerini canlı takip eder (tail) |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Yerel yığının PostgreSQL kabuğunu açar veya SQL'i bir kez çalıştırır. Komut istemcinin çıkış durumunu döndürür. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Yerel yığının Redis kabuğunu açar veya seçilen veritabanında bir Redis komutu çalıştırır. |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | Kayıtlı bir yığın için geçişleri (migration) inceler, yürütür veya denetler (`--release --ledger` ile hazırlanmış yerel sürüm geçişleri dahil) ya da bağımsız çalışma alanı geçiş betiklerini bağımlılık sırasına göre çalıştırır. Bkz. [Veritabanı geçişleri](./migrations.md#preview-and-diagnosis). |
| `omnitron infra reset --yes` | Sahiplenilmiş bağımsız kapsayıcıları yeniden oluşturur ve mevcut birimlerini yeniden kullanır. |

Tek bir ana makinede birden fazla yığın aynı hizmete sahip olduğunda, sahip yığını açıkça seçin. CLI, proje ve yığın etiketlerini eşleştirir ve incelenen kapsayıcıyı kimliğine göre açar. Kapsamlı bir uygulama veritabanının eksik olması komutu hatayla sonlandırır. Uzak bir yığın için düğümünde bir terminal açın ve komutu orada çalıştırın.

```bash
omnitron infra psql payments --stack sample/dev -c 'SELECT current_database()'
omnitron infra redis-cli --stack sample/dev --db 3 XLEN orders
```

→ Tam başvuru kaynağı: [CLI / Altyapı](./cli.md#infrastructure).

## Hata modları {#failure-modes}

| Belirti | Neden | Çözüm |
| ------- | ----- | --- |
| Uygulama "waiting for infrastructure" durumunda takılı kalıyor | Kritik hizmet sağlıksız veya zaman aşımına uğruyor | Kontrol etmek için `omnitron infra status`; `startupTimeout` değerini artırın |
| `omnitron infra up` port çakışması bildiriyor | İki yığın aynı port için yarışıyor | Yığın ayarlarında `portOffsets` kullanın |
| Uzlaştırıcı (reconciler) kapsayıcıyı sürekli yeniden oluşturuyor | İmaj değişmiş ancak önbellek bayat | `docker pull` veya `omnitron infra reset` |
| Uygulamada hayalet ortam değişkenleri var | Eski hizmet bildirimi temizlenmemiş | Hayalet temizleyici (phantom janitor) otomatik olarak halleder; saklama penceresinden sonra yeniden çalıştırın |
| Sağlık kontrolü geçiyor ancak uygulama bağlanamıyor | Ağ güvenlik duvarı / Docker ağı uyuşmazlığı | Kapsayıcının doğru ağda olduğunu doğrulayın; `omnitron infra logs <service>` çıktısını kontrol edin |

## Anti-desenler {#anti-patterns}

- **Uygulama kodunda `DATABASE_URL` değerini sabit kodlamak (hardcoding).** Alt sistemin tüm amacı
  bunu enjekte etmektir. `process.env.DATABASE_URL` üzerinden okuyun.
- **Temel hizmetlerde `critical: true` ayarını atlamak.** Bu olmadan,
  uygulama veritabanı hazır olmadan başlar ve sert biçimde
  çöker. Varsayılan değer `true`'dur; olduğu gibi bırakın.
- **Bir `redis` örneğini DB ofsetleri olmadan geliştirme (dev) ve hazırlık (staging) arasında
  paylaşmak.** Anahtar alanları çakışır. `portOffsets` ve
  `redisDbOffset` kullanın.
- **Bir veritabanını temizlemek için kapsayıcı sıfırlama (reset) kullanmak.** Sıfırlama, adlandırılmış birimleri korur. İçeriğini değiştirmek için veritabanının kendi incelenmiş bakım prosedürünü kullanın.
- **Gizli bilgileri (secret) ortam şablonlarına değişmez değerler olarak gömmek.**
  `${secret:X}` şablonunu kullanın; arka plan servisi (daemon) enjeksiyon zamanında şifreyi çözer.
- **Çözümleyiciyi atlayarak Docker Compose dosyalarını elle yazmak.**
  `omnitron.config.ts` dosyasından sapmalar uzlaştırıcının sürekli yeniden işlem yapmasına (thrashing) yol açar.

## Sağlama öncesi hazırlık {#readiness-before-provisioning}

Bir ortamı başlatmadan önce `omnitron stack diagnose <project> <stack>` komutunu veya **Stacks → Diagnose** seçeneğini
kullanın. Bu bir gözlemdir; uygulama kancalarının (hook) deneme çalıştırması (dry-run)
değildir. Port ayırmadan veya yeni bir sahip kaydetmeden,
sağlamayla aynı çözümleyiciyi kullanarak yerel altyapı planını çözümler.

Otomatik olarak çıkarılan veritabanı ve paket (bucket) gereksinimleri, açık port
veya kimlik bilgisi geçersiz kılmalarına rağmen korunur. Aynı kapsayıcı için çakışan bildirimler,
ilk uygulamanın belirtimini sessizce seçmek yerine planı reddeder.
Geçersiz bir hizmet ön ayarı (preset), farklı bir eski plana geri dönmek yerine
çözümlemeyi başarısız kılar. Kapsam için [Console hazırlık raporlarına](./console.md#stacks) ve
otomasyon için [CLI çıkış kodlarına](./cli.md#stack-management) bakın.

## Ayrıca bakınız {#see-also}

- [Yapılandırma](./configuration.md) — `infrastructure: { ... }` bölümünün bulunduğu yer
- [CLI](./cli.md#infrastructure) — `omnitron infra ...`
- [Hizmetler başvurusu](./services-reference.md) — `OmnitronInfra` yöntemleri
- [Mimari](./architecture.md#infrastructure-subsystem) — bunun nereye oturduğu
