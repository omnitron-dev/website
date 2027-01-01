---
sidebar_position: 7
id: "tr/omnitron/configuration"
slug: "/tr/docs/omnitron/configuration"
title: "Yapılandırma"
description: "omnitron.config.ts, defineEcosystem() ve defineSystem() yapılarının tüm alanları."
locale: "tr"
canonicalId: "omnitron/configuration"
canonicalSha256: "231866d03fd7c92c"
---

# Yapılandırma {#configuration}

Tek bir depo, [birçok stack içeren tek bir projedir](./projects.md). Paylaşılan uygulama tanımları için kök yapılandırmayı kullanın; ek yapılandırmalar yeni projeler oluşturmadan adlandırılmış stack'ler ekleyebilir.

Omnitron iki dosya tarafından yönlendirilir:

| Dosya | Amaç | İçe Aktarımlar |
| ----- | ---- | -------------- |
| `omnitron.config.ts` (depo kökü) | **Ecosystem** — hangi uygulamaların bulunduğu, stack'ler, altyapı | `defineEcosystem({ ... })` |
| `apps/<name>/src/bootstrap.ts` (uygulama başına) | **System** — uygulamanın çalıştırdığı süreçler | `defineSystem({ ... })` |

Ecosystem, veriyi veya bir factory'yi `default` olarak dışa aktarır; bootstrap ise sistem tanımını dışa aktarır. Ecosystem yükleyici, seçilen proje dizininde önce `omnitron.config.ts`, ardından `.js` ve sonra `.mjs` dosyasını arar. `loadEcosystemConfigFile` ile açıkça belirli bir dosya seçilebilir. Daemon, başlatma sırasında her uygulamanın bootstrap dosyasını okur.

Doğrulama kaynağı: `apps/omnitron/src/config/` (types.ts, define-ecosystem.ts, define-system.ts, defaults.ts).

## `defineEcosystem(config)` — `omnitron.config.ts` {#defineecosystemconfig--omnitronconfigts}

```typescript
import { fileURLToPath } from 'node:url';
import { defineEcosystem } from '@omnitron-dev/omnitron';

export default defineEcosystem({
  project: 'my-monorepo',
  apps: [{
    name: 'api',
    cwd: fileURLToPath(new URL('./apps/api/', import.meta.url)),
    bootstrap: fileURLToPath(new URL('./apps/api/dist/bootstrap.js', import.meta.url)),
  }],
});
```

Supervisor, izleme ve günlükleme bölümleri yapılandırmada belirtilmediğinde varsayılan değerlerini kullanır.

### Factory'ler ve güncel yapılandırma okumaları {#factories-and-fresh-configuration-reads}

Asenkron bir factory, derleme girdilerini çalışma zamanı gizli anahtarlarından ayırabilir:

```typescript
import { readFile } from 'node:fs/promises';
import { defineEcosystem } from '@omnitron-dev/omnitron';
import type { EcosystemPhase } from '@omnitron-dev/omnitron/config';
import { selectedApplication } from './selected-registration.js';

export default async ({ phase }: { phase: EcosystemPhase }) => defineEcosystem({
  apps: [{
    name: 'api',
    ...selectedApplication,
    ...(phase === 'runtime' && {
      env: { API_TOKEN: (await readFile(new URL('./.local/api-token', import.meta.url), 'utf8')).trim() },
    }),
  }],
});
```

`runtime` varsayılan aşamadır. Standart sürüm oluşturucu `release` değerini sağlar; örnekteki belirteci okumasına gerek yoktur. Örnekte seçilen uygulamanın yine de bir bootstrap, betik veya tam sürüm referansı bildirmesi gerekir. Derleme girdileri ve içe aktarılan kayıtlar [kaynak kabulü](./releases.md) sürecine katılır.

Her okuma işlemi, asıl dosyayı ve onun tüm yerel içe aktarma grafiğini yeni ve kısa ömürlü bir süreç içinde değerlendirir. Geçişli bir içe aktarmada yapılan değişiklik bir sonraki yeniden yüklemede geçerli olur; önceki bir seçimden kalma herhangi bir ESM veya CommonJS önbelleği tutulmaz. TypeScript, `import.meta.url`, `createRequire`, çağrıyı yapan çalışma dizini ve mevcut ortam değişkenleri normal anlamlarını korur. Göreli uygulama yolları ardından yapılandırma dizinine bağlanır; açıkça belirtilen mutlak `cwd` değeri ise olduğu gibi korunur.

Factory; yalın bildirimsel nesneler, diziler ve sonlu ilkel değerler döndürür. İsteğe bağlı `undefined` değerleri korunur. Sonucun içindeki fonksiyonlar, erişimciler (accessors), sınıf örnekleri, döngüsel referanslar, semboller ve bigint değerleri sessizce kaldırılmak veya dönüştürülmek yerine reddedilir. Çalıştırılabilir yaşam döngüsü kancalarını (hooks) ecosystem sonucuna değil, `defineSystem` içine yerleştirin. Bir factory servisleri başlatmamalı veya denetleyicinin `process.env` değerini değiştirmeye bel bağlamamalıdır; çünkü okumadan sonra kendi süreci sonlanır. Yapılandırma, dosya sistemi ve ağ erişimine sahip güvenilir çalıştırılabilir kod olmayı sürdürür; bu yalıtım izinleri değil, güncelliği ve yaşam süresini kontrol eder.

```typescript
import { loadEcosystemConfig, loadEcosystemConfigFile } from '@omnitron-dev/omnitron/config';

const config = await loadEcosystemConfig(projectDirectory, 'runtime', { timeoutMs: 30_000 });
const build = await loadEcosystemConfigFile(configFile, 'release', { timeoutMs: 30_000 });
```

`EcosystemLoadOptions.timeoutMs` varsayılan olarak 60 saniyedir ve on dakikaya kadar pozitif bir değer kabul eder. Tanım ve ecosystem okumaları aynı alt süreç yaşam döngüsünü kullanır: çağıran taraf sonucu ve sürecin sonlanmasını bekler, zaman aşımı sınırı okuyucuyu sonlandırır ve üst sürecin bağlantısının kesilmesi bekleyen asenkron bir okumayı bitirir. Çıktı özeldir ve 1 MiB ile sınırlıdır; döndürülen veri ise 16 MiB ile sınırlıdır. Hatalar sınırlı uzunlukta, kimlik bilgileri gizlenmiş bir neden ve sebep bilgisi saklar. İçe aktarma çıktısı CLI JSON çıktısını kirletmez.

### Üst düzey alanlar — `IEcosystemConfig` {#top-level-fields--iecosystemconfig}

| Alan           | Tür                                                        | Zorunlu  | Varsayılan                           |
| -------------- | ---------------------------------------------------------- | :------: | ------------------------------------ |
| `project`      | `string`                                                   |          | —                                    |
| `apps`         | `IEcosystemAppEntry[]`                                     |    ✓     | —                                    |
| `stacks`       | `Record<StackName, IStackConfig>`                          |          | —                                    |
| `infrastructure` | `InfrastructureConfig`                                   |          | —                                    |
| `gateway`      | `{ port?, configDir?, image? }`                            |          | port `8080`, imaj `openresty/openresty:alpine` |
| `supervision`  | `{ strategy, maxRestarts, window, backoff }`               |          | one_for_one / 5 / 60 000 ms / expo (`defineEcosystem` içinde isteğe bağlıdır, çözümlenmiş `IEcosystemConfig` üzerinde doldurulur) |
| `monitoring`   | `{ healthCheck, metrics }`                                 |          | 15 sn / 5 sn (`defineEcosystem` içinde isteğe bağlıdır, çözümlenmiş `IEcosystemConfig` üzerinde doldurulur) |
| `logging`      | `{ level, maxSize, maxFiles, compress, databaseRetentionDays }` |          | info / 50 MB / 10 / true / 14 gün (`defineEcosystem` içinde isteğe bağlıdır, çözümlenmiş `IEcosystemConfig` üzerinde doldurulur) |

`StackName` türü `'dev' | 'test' | 'staging' | 'prod' | string` şeklindedir.

### `IEcosystemAppEntry` {#iecosystemappentry}

`apps[]` içindeki her bir girdi:

```typescript
interface IEcosystemAppEntry {
  name:           string;
  bootstrap?:     string;      // bootstrap mode (preferred)
  script?:        string;      // classic mode (legacy)
  releaseFrom?:   ReleaseArtifactReference; // { readonly release: string; readonly manifestSha256: string; readonly app: string }
  releaseEntry?:  string;      // compiled entry path inside an installed release artifact
  requestOnlyEntry?: string;   // compiled request-only entry for shifted-port migration verification
  releaseRoot?:   string;      // physical root directory marking an installed release boundary
  enabled?:       boolean;     // default true
  critical?:      boolean;     // daemon shuts down if this crashes past maxRestarts
  dependsOn?:     string[];    // start order
  env?:           Record<string, string>;
  cwd?:           string;      // auto-stamped to project dir
  restartPolicy?: IRestartPolicy; // supports afterExhaustion: 'manual' | 'retry'
  startupTimeout?: number;
  watch?:         string | IWatchConfig | false;
  staticCheckoutFiles?: string[]; // exact cwd-relative tracked static browser assets on classic watch:false apps eligible for sdk reattest
  readiness?:     AppReadinessConfig;
}
```

| Alan            | Amaç                                                                      |
| --------------- | ------------------------------------------------------------------------- |
| `name`          | Benzersiz uygulama kimliği — tüm CLI komutları tarafından kullanılır      |
| `bootstrap`     | `cwd`'ye göreli veya mutlak kaynak ya da derlenmiş bootstrap yolu         |
| `script`        | Klasik bir `main.ts` dosyasına giden yol (eski tek süreçli uygulamalar)   |
| `enabled`       | `false` olduğunda `startAll` sırasında atlanır                            |
| `critical`      | `maxRestarts` sınırını aşan çökmeler **daemon**'u durdurur                |
| `dependsOn`     | Bu uygulamayı başlatmadan önce belirtilen uygulamaların sağlıklı olduğunu bildirmesini bekler |
| `env`           | Süreç ortam değişkenlerinin üzerine birleştirilen uygulama düzeyi ortam değişkenleri |
| `cwd`           | Göreli yollar için temel dizin; otomatik olarak yapılandırma dizinine ayarlanır |
| `restartPolicy` | Uygulama bazında ecosystem `supervision` geçersiz kılma ayarı (`afterExhaustion: 'manual' \| 'retry'` dahil) |
| `releaseFrom`   | Doğrulanmış bir üretici sürüm yapıtını içe aktaran `ReleaseArtifactReference` (`{ release, manifestSha256, app }`) |
| `releaseEntry` / `requestOnlyEntry` / `releaseRoot` | Sürüm destekli uygulamalar için derlenmiş giriş noktası, yalnızca istek doğrulama girişi ve kurulu sınır kökü |
| `startupTimeout`| Başarısız sayılmadan önce hazır olma el sıkışması için azami milisaniye (varsayılanlar: bootstrap alt süreçleri için `60_000` ms, klasik `script` uygulamaları için `30_000` ms) |
| `watch`         | Geliştirme modu dosya izleme: string=dizin; tam yapılandırma; veya `false` |
| `staticCheckoutFiles` | Yalnızca checkout üzerinden `omnitron sdk reattest` işlemine uygun, klasik `watch: false` uygulamalarındaki tam `cwd`-göreli izlenen statik tarayıcı varlıkları (`.css`, `.png`, `.jpg`/`.jpeg`, `.webp`, `.gif`, `.ico`, `.woff`, `.woff2`) |

Bir ecosystem girdisi tek bir uygulamayı tanımlar. Kopya sayılarını `processes[].instances` ile tekil `defineSystem` süreç girdilerinde bildirin; klasik bir `script` girdisi tek bir süreç başlatır. Uygulama genelinde geçerli bir `instances` geçersiz kılma ayarı yoktur. Mevcut bir yapılandırmadaki birden farklı bir çarpan, istenenden daha az süreci sessizce başlatmak yerine yaşam döngüsü değişikliklerinden önce reddedilir. Çalışma zamanı havuz boyutlandırması `omnitron scale <app> <count> --process <pool>` komutunu kullanır ve bildirilen topolojiyi yeniden yazmaz.

### `AppReadinessConfig` {#appreadinessconfig}

`probes` 1–16 arası benzersiz adlandırılmış denetim içerir. `intervalMs` (1–300 saniye, varsayılan 5 saniye) sonucun yeniden kullanım süresini sınırlar; `timeoutMs` (100 ms–10 saniye, varsayılan 3 saniye) her HTTP denetimini sınırlar. HTTP yoklamaları (probes) `url`, isteğe bağlı başarılı `expectedStatus` ve 1–16 arası tam JSON skaler alanı içeren isteğe bağlı `expect` bildirir. Klasik uygulama başına tek bir heartbeat yoklaması, `cwd`'ye göreli `file` ve `maxAgeMs` (1 saniye–24 saat) bildirir. Bu raporda birden fazla alan denetimini birleştirin. Bootstrap uygulamaları tamamlanan işi `hooks.onHealthCheck` aracılığıyla bildirir. Bkz. [hazır olma ve heartbeat örnekleri](./diagnostics.md#classic-services-and-completed-work).

### `IWatchConfig` {#iwatchconfig}

```typescript
interface IWatchConfig {
  directory: string;        // relative to cwd or absolute
  include?:  string[];      // additional directories
  ignore?:   string[];      // whole path segments; merged with defaults
  debounce?: number;        // default 300 ms
}
```

Dosya sistemi izleyicisi tam yol segmentlerini karşılaştırır: `['test']` bir test dizinini hariç tutar; `['test/**']` bir glob değildir ve hiçbir segmentle eşleşmez. Varsayılanlar `node_modules`, `dist`, `.git` ve test dizinlerini içerir. Önyükleme (bootstrap) kaynak değişiklikleri, çalışma alanı kütüphaneleri dahil olmak üzere derleyicinin içe aktarma grafiğini kullanır. Her iki izleyici modu için [geliştirme tarifine](./recipes.md) bakın.

İzleme (watch), paylaşılan bir sahip içindeki bir uygulama politikasıdır. Kurulu sürümler, diğer uygulamalar geliştirme modunu kullansa bile hem izleyicilerden hem de kaynak derlemesinden hariç tutulur. `releaseRoot` alanları kurulu yürütme sınırını işaretler; başlatma makbuzları (launch receipts) ve bütünlük kontrolleri yine de dosyalarını doğrular. Sürüm kabulünü (release admission) atlamak için bir kaynak girdisine `releaseRoot` eklemeyin.

`watch: false`, bir kaynak girdisi için otomatik yeniden derlemeyi ve yeniden başlatmayı bastırır; açık bir yeniden başlatma yine de geçerli TypeScript kaynaklarını derler. İzlemeyi devre dışı bırakmak, izleyicinin sonlandırılmasını bekler ve sıraya alınmış otomatik yeniden başlatmaları iptal eder. Etkinleştirmek ise devre dışı bırakıldığı süre boyunca yapılan değişiklikleri başka bir düzenleme gerektirmeden uzlaştırır.

Bir uygulama, bir yeniden başlatma tarafından hâlihazırda durduruluyorken açıkça yeniden tanımlanırsa, özdeş bir yeniden tanımlama dahil olmak üzere önceki yeniden başlatma isteği iptal edilir. Uygulama geçerli tanımıyla durdurulmuş olarak kalır; onu inceleyin ve açıkça başlatın. Global izlemeyi tek başına devre dışı bırakmak, uygulamanın tanımı değişmediğinde hâlihazırda kabul edilmiş bir yeniden başlatmanın tamamlanmasına izin verir.

Kurulu bir yığını durdurmak ve sürdürmek, doğrulanmış sürümünü bu izleme politikasından bağımsız olarak korur. Bu garantiler güncel bir yürütme sahibi gerektirir; yalnızca denetleyiciyi (controller) güncellemek, daha eski bir sahipte hâlihazırda yüklü olan izleyiciyi değiştiremez.

### `IStackConfig` {#istackconfig}

Bir yığın (stack), bir proje içindeki bir ortamın kapsamını belirler. Önyükleme ve otomatik kurtarma, etkinleştirilmiş yığınları birbirinden bağımsız olarak kabul eder: yerel Docker kullanılabilirliği, uzak bağlantıyı veya harici altyapı kullanan yığınları engellemez. Sağlama (provisioning) hataları etkilenen yığına bağlı kalır ve yığın bir ila on beş dakika arasında kendi üstel geri çekilmesiyle (exponential backoff) yeniden dener. Çalışan ve performansı düşmüş (degraded) yığınlar uygulama gözetimi altında kalır; kurtarma işlemi bunları topluca yeniden başlatmaz.

```typescript
interface IStackConfig {
  infrastructureOwnership?: 'stack' | 'controller' | 'external';
  managedOrigin?:      { project: string; stack: string };
  installedHandoff?:   ManagedHandoff;
  type:               'local' | 'remote' | 'cluster';
  watch?:             boolean;
  nodes?:             IStackNode[];
  infrastructure?:    Partial<InfrastructureConfig>;
  settings?:          IStackSettings;
  apps?:              string[] | 'all';
  portRange?:         { start: number; end: number };
  serviceOverrides?:  Record<string, IServiceOverride>;
  capacity?:          StackCapacity; // opt-in shared traffic & replica reserve budget
  release?:           StackReleaseRequirements;
}
```

| Alan | Etki |
| ----------------- | ----------------------------------------------------------------------------------- |
| `type` | `local` — tek ana bilgisayar; `remote` — tek uzak ana bilgisayar; `cluster` — çok düğümlü |
| `infrastructureOwnership` | `stack` (varsayılan) sağlamaya/geçişlere sahiptir; `controller` sahip olmayan üretilmiş bir düğüm tahsisidir; `external` açıkça yapılandırılmış mevcut servisleri kullanır |
| `managedOrigin` | `controller` tahsisleri için zorunlu kaynak proje/yığın bağlaması; hiçbir zaman bir proje temel adından (basename) çıkarılmaz |
| `watch` | Yönetilen kaynak uygulamalar için varsayılan `true`; gerektiğinde açıkça devre dışı bırakın |
| `nodes` | `remote`/`cluster` için: `IStackNode` katılımcılarının listesi |
| `infrastructure` | Ekosistem `infrastructure` yapılandırmasının yığın bazında geçersiz kılınması |
| `settings` | Konteyner öneki, port ofsetleri, ortam değişkenleri, günlük düzeyi |
| `apps` | `'all'` veya açık liste — bu yığında hangi ekosistem uygulamalarının çalışacağı |
| `portRange` | Yığın servisleri için bu aralık içinde portları otomatik tahsis eder |
| `serviceOverrides` | Bildirilen altyapının servis bazında geçersiz kılınması (harici ana bilgisayara yönlendirme vb.) |
| `capacity` | `omnitron topology capacity` ve kademeli dağıtım (rolling-deployment) duraklatma kabulü tarafından kullanılan isteğe bağlı `StackCapacity` (`apps`, `peakConnections`, `peakRequestsPerSecond`, `connectionsPerNode`, `requestsPerSecondPerNode`, `headroomPercent`, `reserveNodes`, isteğe bağlı `monthlyCostPerHost`) |
| `release` | `StackReleaseRequirements`: `mode`, `requiredGates`, `requiredProducerGates`, `requireOnRemote`, `verifiedOn`, `attest?: { provision?: boolean }` |
| `installedHandoff` | Alıcıya yerel doğrulanmış sürüm kurulum işaretçileri (hiçbir zaman devir RPC'si üzerinden sağlanmaz) |

Sahip olmayan modlar yalnızca yerel uygulama tahsisleri için geçerlidir. Açık uygulama bağlantı ayarlarını korurlar, yığın düzeyindeki altyapı bildirimlerini ve `serviceOverrides` ayarlarını reddederler ve diğer yığınlara ait olabilecek ekosistem altyapısı varsayılanlarını yok sayarlar. Gereksinim keşfi, bir düğüme yedek servisler oluşturma veya bunların geçişlerini (migrations) çalıştırma yetkisi vermez. Bkz. [altyapı sahipliği](./infrastructure.md#infrastructure-ownership).

### `IStackNode` {#istacknode}

```typescript
interface IStackNode {
  nodeId?: string;                                 // registered node ID; required for clustered lifecycle effects
  host:    string;
  port?:   number;                                 // daemon port; default 9700
  role:    'app' | 'database' | 'cache' | 'gateway' | 'worker' | 'master';
  apps?:   string[];                               // default 'all'
  ssh?:    { user?; privateKey?; port? };
  label?:  string;
}
```

Her uzak düğüm kendi omnitron arka plan servisini (daemon) çalıştırır (genellikle **slave** olarak). Master arka plan servisi, `OmnitronSync` servisi aracılığıyla durum çoğaltmasını koordine eder.

### `IStackSettings` {#istacksettings}

```typescript
type StackEnvValue = string | { readonly secret: string };

interface IStackSettings {
  redisDbOffset?:              number;   // stack gets non-overlapping Redis DB range
  containerPrefix?:            string;   // default `${project}-${stack}`
  env?:                        Record<string, StackEnvValue>;
  appEnv?:                     Record<string, Record<string, StackEnvValue>>; // per-app env/secret overrides
  logLevel?:                   'fatal'|'error'|'warn'|'info'|'debug'|'trace';
  portOffsets?:                { postgres?, redis?, minio? };
  deploymentLeaseWaitSeconds?: number;
  maintenance?:                { noticeSeconds?: number; etaSeconds?: number; disabled?: boolean };
}
```

Port ofsetleri, `dev` ve `staging` yığınlarını aynı ana bilgisayarda yan yana çalıştırmanıza olanak tanır:

```typescript
stacks: {
  dev:     { type: 'local', settings: { redisDbOffset: 0,  portOffsets: { postgres: 0,  redis: 0,  minio: 0 } } },
  staging: { type: 'local', settings: { redisDbOffset: 5,  portOffsets: { postgres: 10, redis: 10, minio: 10 } } },
}
```

### `supervision` — yeniden başlatma politikası {#supervision--restart-policy}

```typescript
supervision: {
  strategy:     'one_for_one' | 'one_for_all' | 'rest_for_one';
  maxRestarts:  number;
  window:       number;            // ms
  backoff:      IBackoffOptions;   // from titan-pm
}
```

| Strateji | Davranış |
| --------------- | ------------------------------------------------------------------ |
| `one_for_one` | Yalnızca çöken uygulamayı yeniden başlat; diğerleri devam eder |
| `one_for_all` | Bir uygulama çöktüğünde tüm uygulamaları yeniden başlat (atomik yığın yeniden başlatması) |
| `rest_for_one` | Çöken uygulamayı + ondan sonra başlatılan her uygulamayı yeniden başlat (basamaklı düzeltme) |

Varsayılanlar: `one_for_one` / `5` yeniden başlatma / `60 000` ms penceresi / üstel geri çekilme `{ initial: 1 000, max: 30 000, factor: 2 }`.

### `monitoring` {#monitoring}

```typescript
monitoring: {
  healthCheck: { interval: 15_000, timeout: 5_000 },
  metrics:     { interval: 5_000, historyMaxAge: '7d' },
  // alertSink?: { app: string; service: string; method: string; host?: string }
}
```

| Alan | Etki |
| ------------------------- | ----------------------------------------------- |
| `healthCheck.interval` | Yoklamaların ne sıklıkla çalıştığı (varsayılan 15 s) |
| `healthCheck.timeout` | Yoklama başına zaman aşımı (varsayılan 5 s) |
| `metrics.interval` | Örnekleme sıklığı (varsayılan 5 s) |
| `metrics.historyMaxAge` | Kalıcı geçmiş süresi (varsayılan olarak `7d`); Titan süreyi doğrular. Sanal `storageRoots` kullanan yönetilen master düğümlerde `ControllerMetricsStorage`, ana bilgisayar rezervlerini korur ve arşivleme sıklığını uyarlar ([gözlemlenebilirlik](./observability.md#virtual-host-reserve-protection)) |
| `metrics.retention` | Eski sayısal ayar; kalıcı depoyu kontrol etmez |
| `alertSink` | Arka plan servisi uyarıları için isteğe bağlı Netron teslim hedefi `{ app, service, method, host? }` |

### `logging` {#logging}

```typescript
logging: {
  level:    'info',            // fatal | error | warn | info | debug | trace
  maxSize:  '50mb',            // per-app file size threshold
  maxFiles: 10,                // rotated files to keep
  compress: true,              // gzip rotated files
  databaseRetentionDays: 14,   // age limit for rows in the `logs` table
}
```

`maxSize` ve `maxFiles`, diskteki döndürülen **dosyaları** sınırlar. `databaseRetentionDays` ise **tabloyu** sınırlar — farklı bir hata moduna sahip ayrı bir depodur ve bu ayar var olana kadar tablonun hiçbir sınırı yoktu: geliştirme ana bilgisayarı 13 GB `logs` boyutuna ulaşmıştı. İki hafta, hafta sonundan kalan bir olayı incelemek için yeterince uzun, tablonun diskteki en büyük şey olmaktan çıkması için ise yeterince kısadır.

Saklama (retention) politikası satırları siler; dosyayı küçültmez. Postgres, serbest bırakılan sayfaları tablo içinde tutar ve yeniden kullanır; bu nedenle bir kez büyümüş bir tablo diskte büyük kalır — `doctor` bunu ayrı olarak `db.bloated` şeklinde raporlar ve `VACUUM FULL` veya `pg_repack` ile geri kazanmanızı söyler. Canlı satır sayısından çok daha büyük bir `logs` tablosu, saklamanın çalıştığı ancak alanın işletim sistemine geri verilmediği anlamına gelir.

Arka plan servisi, aldığı yapılandırmada anahtar bulunmadığında saklamayı **kapatır** — toplayıcı içinde seçilen yanlış bir varsayılan değer, kimsenin silinmesini istemediği geçmişi silebilir. Normal yolla yüklenen yapılandırmalar yukarıdaki varsayılanı taşır; elle oluşturulanlar taşımaz.

Uygulama bazlı geçersiz kılmalar `IAppDefinition.observability.logging` içinde yer alır (aşağıdaki `defineSystem` bölümüne bakın).

### `gateway` {#gateway}

```typescript
gateway: {
  port:      8080,
  configDir: 'infra/nginx',
  image:     'openresty/openresty:alpine',
}
```

Yapılandırıldığında Omnitron, her yığın için bir OpenResty/Lua ağ geçidi (gateway) konteyneri sağlar — ters proxy, bakım modu (Redis üzerinden yönetilir), hız sınırlama (rate limiting), gelecekte PoW captcha.

## `defineSystem(definition)` — uygulama bazlı `bootstrap.ts` {#definesystemdefinition--per-app-bootstrapts}

```typescript
import { defineSystem } from '@omnitron-dev/omnitron';

export default defineSystem({
  name:    'api',
  version: '1.0.0',
  processes: [
    {
      name:   'http',
      module: './modules/http.module.js',
      transports: { http: { port: 3000 } },
      health:     { enabled: true },
    },
    {
      name:   'worker',
      module: './modules/worker.module.js',
      instances: 3,
      scaling: { strategy: 'auto', maxInstances: 10, targetCPU: 70 },
    },
  ],
  observability: { metrics: true, logging: { level: 'info' } },
});
```

### Üst düzey alanlar — `IAppDefinition` {#top-level-fields--iappdefinition}

| Alan             | Tür                                                                                                                                 | Zorunlu  |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------- | :------: |
| `name`           | `string`                                                                                                                            |    ✓     |
| `version`        | `string`                                                                                                                            |    ✓     |
| `processes`      | `IProcessEntry[]` — ≥ 1 öğe içermelidir                                                                                             |    ✓     |
| `requires`       | `IAppRequirements` *(kullanımdan kaldırıldı; `config/default.json` içinde `omnitronConfig.infrastructure` kullanın)*                  |          |
| `auth`           | Uygulama düzeyinde kimlik doğrulama yöneticisi / JWT yapılandırması                                                                 |          |
| `config`         | `{ sources?, envPrefix? }`                                                                                                          |          |
| `shutdown`       | `{ timeout?, priority?, drainConnections? }`                                                                                       |          |
| `hooks`          | `beforeCreate`, `afterCreate`, `beforeStart`, `afterStart`, `beforeStop`, `afterStop`, `onHealthCheck`                              |          |
| `omnitronConfig` | `OmnitronAppConfig` — bildirimsel altyapı (veritabanı, redis, s3, özel servisler)                                                   |          |
| `env`            | `Record<string, string>`                                                                                                            |          |
| `cwd`            | `string`                                                                                                                            |          |
| `observability`  | `{ metrics?, tracing?, logging? }`                                                                                                  |          |

### `IProcessEntry` — `defineSystem` yapısının kalbi {#iprocessentry--the-heart-of-definesystem}

Her girdi tam olarak bir fork'a (veya `instances > 1` olduğunda N fork'tan oluşan bir havuza) dönüşür.

```typescript
interface IProcessEntry {
  name:            string;
  module:          string;     // path to the @Module file
  critical?:       boolean;
  instances?:      number;     // > 1 = PM pool with load balancing
  topology?:       { expose?: boolean; access?: string[] };
  transports?:     { http?: IHttpTransportConfig; websocket?: IWebSocketTransportConfig };
  rateLimit?:      ProcessRateLimit; // shared HTTP + WS TransportRequestLimiter per worker
  auth?:           IAppDefinition['auth'] | false;
  health?:         { enabled?, interval?, timeout?, retries? };
  startupTimeout?: number;     // default 60_000 for bootstrap children (30_000 for classic script apps)
  scaling?:        { strategy?, maxInstances?, targetCPU?, targetMemory?, queueThreshold?, cooldownPeriod? };
  restartPolicy?:  IRestartPolicy;
  env?:            Record<string, string>;
  customRoutes?:   Array<{ method, pattern, handler }>;
  activation?:     'after-ready'; // defers activation via hooks.prepare until all workers & probes pass (single-instance only)
  hooks?:          /* same shape as IAppDefinition.hooks, plus prepare?: (app, signal) => Promise<PreparedOperation> */;
  observability?:  { metrics?, logging? };
}
```

#### Topoloji — süreçler arası servis ağı {#topology--cross-process-service-mesh}

```typescript
processes: [
  // Worker exposes its @Service to other processes:
  { name: 'aggregator', module: './aggregator.module.js',
    topology: { expose: true } },

  // Consumer injects proxies to specific sibling services:
  { name: 'gateway', module: './gateway.module.js',
    topology: { access: ['AggregatorService'] } },
]
```

- `expose: true` — Omnitron bu süreçteki `@Service` üst verilerini otomatik olarak keşfeder ve uygulamanın özel Netron bağlamına bir proxy kaydeder. Havuzlar yük dengelemeli dağıtım (load-balanced dispatch) kullanır; tekil süreçler (singleton) mevcut alt süreçlerini takip eder.
- `access: [...]` — bu sürecin ihtiyaç duyduğu Netron servis adlarının listesi. Bootstrap, proxy'leri `createToken('topology:{ServiceName}')` altında DI'a enjekte eder.

Servis adları tek bir uygulama başlatması içinde çözümlenir. Başka bir projedeki veya stack'teki aynı adlar bağımsızdır; tek bir uygulama içindeki mükerrer sağlayıcılar başlangıcı başarısız kılar. Bkz. [uygulama servis izolasyonu](./topology.md#application-service-isolation).

`access`, enjekte edilen kardeş proxy'leri bildirir. Tek bir uygulamadaki süreçler uygulamanın özel servis ad alanını paylaşır. Bu, söz konusu kardeş süreçler arasında işletim sistemi düzeyinde izolasyon veya metot bazlı yetkilendirme oluşturmaz.

#### Aktarımlar {#transports}

```typescript
interface IHttpTransportConfig {
  port: number;
  host?: string;
  cors?: any;
  // ...
}

interface IWebSocketTransportConfig {
  port: number;
  host?: string;
  path?: string;
  // ...
}
```

Netron'u bu belirli süreç üzerinden ilgili protokollerde dışa açmak için `transports.http.port` veya `.websocket.port` ayarlarını yapın.

#### Ölçeklendirme (havuz modu, `instances > 1`) {#scaling-pool-mode-instances--1}

```typescript
scaling: {
  strategy:        'auto' | 'fixed',
  maxInstances:    10,
  targetCPU:       70,         // % per instance
  targetMemory:    80,         // % heap
  queueThreshold:  100,        // pending RPC calls before scale-up
  cooldownPeriod:  60_000,
}
```

`auto` stratejisi `titan-pm` otomatik ölçekleyicisini kullanır — orkestratör hedeflere göre worker ekler veya kaldırır. `fixed` ise yükten bağımsız olarak bildirilen `instances` sayısını sabit tutar.

#### Süreç bazlı kimlik doğrulama {#per-process-auth}

```typescript
processes: [
  // Inherit app-level auth:
  { name: 'http', module: './http.js' },

  // Override:
  { name: 'metrics', module: './metrics.js', auth: false },  // explicitly no auth
  { name: 'admin',   module: './admin.js',
    auth: { jwt: { enabled: true, tokenCacheTtl: 60 } } },
]
```

`auth: false` açıkça devre dışı bırakır; belirtilmezse uygulamanın kimlik doğrulama ayarını miras alır.

### `OmnitronAppConfig` — bildirimsel altyapı (uygulama bazlı `config/default.json`) {#omnitronappconfig--declarative-infrastructure-per-app-configdefaultjson}

`config/default.json` içinde `omnitron` anahtarı altında yer alır (`bootstrap.ts` içinde değil):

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

| Alan              | Tür                                                           |
| ----------------- | ------------------------------------------------------------- |
| `database`        | `boolean \| { dialect?, pool?, extensions?, dedicated? }` (`dedicated` okunmaz; her uygulama stack'in paylaşılan PostgreSQL konteynerinde kendi veritabanını alır) |
| `redis`           | `boolean \| { prefix?, dedicated? }` (`dedicated` okunmaz; her uygulama atanmış bir DB indeksiyle stack'in Redis konteynerini paylaşır) |
| `s3`              | `boolean \| { bucket?, quota? }`                              |
| `services`        | `{ discovery?, notifications?, pricing? }`                    |
| `infrastructure`  | `Record<string, IServiceRequirement>` — özel konteynerler     |

`services`, daemon'ın sağladığı altyapı yerine sizin için bağladığı paylaşılan yetenekleri etkinleştirir:

| Bayrak | Neyi bağlar |
| ---- | ------------- |
| `discovery` | Uygulamayı servis keşfine (service discovery) kaydeder |
| `notifications` | Uygulamayı bildirimler Redis veritabanına bağlar |
| `pricing` | `pricingRedis` bilgisini — host, port, parola ve **fiyatlandırma uygulamasının kendi Redis veritabanı indeksini** — enjekte eder; böylece bu uygulama fiyat verilerini RPC üzerinden istemek yerine doğrudan kaynaktan okuyabilir |

`pricing` varlığını bilmeye değer olandır: tasarım gereği uygulamalar arasıdır, veritabanı indeksi sizin tarafınızdan yazılmak yerine daemon tarafından tahsis edilir ve başka hiçbir şey bir uygulamaya başka bir uygulamanın Redis'ine bağlantı vermez.

Omnitron bunları okur, eksik altyapıyı sağlar ve çözümlenmiş ortam değişkenlerini (`DATABASE_URL`, `REDIS_URL`, `SEARCH_URL`) başlangıçta uygulamaya enjekte eder. Uygulama hiçbir zaman altyapı adreslerini sabit kodlamaz.

→ Tam referans: [Altyapı](./infrastructure.md).

### Yaşam döngüsü kancaları {#lifecycle-hooks}

Uygulama ve süreç düzeyindeki `hooks` aynı yapıya sahiptir:

```typescript
hooks: {
  beforeCreate?: () => Promise<void>;
  afterCreate?:  (app: any) => Promise<void>;
  beforeStart?:  (app: any) => Promise<void>;
  prepare?:      (app: any, signal: AbortSignal) => Promise<PreparedOperation>; // required when activation: 'after-ready'
  afterStart?:   (app: any) => Promise<void>;
  beforeStop?:   (app: any) => Promise<void>;
  afterStop?:    () => Promise<void>;
  onHealthCheck?: (app: any) => Promise<{
    status: 'healthy' | 'degraded' | 'unhealthy';
    checks?: Array<{ name: string; status: 'pass' | 'warn' | 'fail'; message?: string }>;
  }>;
}
```

Süreç düzeyindeki kancalar uygulama düzeyindekileri geçersiz kılar. Şema tutarlılık kontrolleri için `beforeStart`, aktivasyonu doğrulanmış worker ve prob hazır olma durumuna bağlamak için (tek örnekli süreçlerde `afterStart` yerine `activation: 'after-ready'` ile; herhangi bir süreç `activation` bildirdiğinde varsayılan `shutdown.timeout` değeri `15_000` ms / `PREPARED_SHUTDOWN_MS` olur) `prepare`, önbellek ön yüklemesi (cache priming) için `afterStart`, sağlık probuna özel kontroller sunmak için ise `onHealthCheck` kullanın. Eyleme geçirilebilir `message` değerlerine sahip adlandırılmış `checks` döndürün: `details` gibi rastgele alanlar süreç sağlık sözleşmesinin bir parçası değildir. Daemon hem CLI hem de Console için kontrol adlarını ve mesajlarını korur. Bkz. [alan hazır olma durumu](./diagnostics.md#domain-readiness).

### Özel rotalar {#custom-routes}

```typescript
processes: [{
  name: 'http',
  module: './http.module.js',
  transports: { http: { port: 3000 } },
  customRoutes: [
    { method: 'GET', pattern: '/healthz',
      handler: async () => new Response('ok', { status: 200 }) },
    { method: 'POST', pattern: '/webhooks/github',
      handler: async (req) => handleGithub(req) },
  ],
}]
```

Özel rotalar, Netron ile dışa açılan servislerle birlikte aynı HTTP aktarımı üzerinde yer alır.

## Daemon yapılandırması — `IDaemonConfig` (proje yapılandırması değildir) {#daemon-config--idaemonconfig-not-project-config}

Daemon'ın kendi yapılandırması — yollar, portlar, rol, küme, gizli anahtarlar (secrets), sağlık izleyicisi — `omnitron.config.ts` içinde **değildir**. Varsayılanlar yerleşiktir (bkz. [Daemon / yapılandırma varsayılanları](./daemon.md#daemon-configuration)). Desteklenen örnek politikasını `~/.omnitron/config.json` (veya seçilen `OMNITRON_HOME`) içinde kalıcı hale getirin. CLI bayrakları ve ortam değişkenleri yalnızca açıkça dışa açtıkları ayarları geçersiz kılar. Bunlar canlı değişiklikler değil, başlangıç ayarlarıdır.

```typescript
interface IDaemonConfig {
  socketPath:  string;     // ~/.omnitron/daemon.sock
  port:        number;     // TCP, default 9700
  host:        string;     // bind address; effectiveBindHost() defaults to 127.0.0.1 on master, 0.0.0.0 on slave when omitted
  advertiseHost?: string;  // advertised cluster host when different from bind address
  httpPort:    number;     // default 9800
  consoleBindHost?: string; // bind address for Console HTTP/WS listener
  pidFile:     string;     // ~/.omnitron/daemon.pid
  stateFile:   string;     // ~/.omnitron/state.json (legacy import path; live state is data/daemon-state.db)
  logDir:      string;     // ~/.omnitron/logs
  role:        'master' | 'slave';
  master?:     { host: string; port: number };
  sync?:       ISyncConfig;
  cluster?:    { enabled, discovery?: 'postgres' | 'redis' | 'static', clusterId?, recipientId?, leaseTtlMs?, heartbeatInterval? };
  secrets?:    { provider: 'file'|'env'; path?; passphrase? };
  auth?:       { jwtSecret? };
  wsMaxPayload?: number;   // max inbound WebSocket frame size in bytes (default 8 MiB)
  ownerRecovery?: { authorityFile: string }; // path to mode-0600 commissioned owner-recovery authority JSON (master only)
  requestRateLimit?: { windowMs?, maxRequests?, globalMaxRequests?, trustProxy?, enabled?, whitelist?: string[] };
  httpRateLimit?:    { windowMs?, maxRequests?, globalMaxRequests?, trustProxy?, enabled?, whitelist?: string[] }; // legacy alias
  releaseBuildConcurrency?: number;
  executionHost?:    { enabled: boolean; directory?: string }; // resident execution owner toggle and state dir
  files?:            { enabled?: boolean; roots?: Array<{ id: string; label: string; path: string; readOnly?: boolean }> };
  healthMonitor?: { intervalMs?, concurrency?, offlineTimeoutMs?, startupTimeoutMs?, ...retentionDays? }; // intervalMs defaults to 60 000 ms in DEFAULT_DAEMON_CONFIG
  applicationReadiness?: Record<string, AppReadinessConfig>; // qualified app names, HTTP fallback
  backups?: { databaseTimeoutMs?: number; scheduledDatabaseExclusions?: string[] };
  terminal?: Partial<TerminalPolicy>; // programmatic IDaemonConfig startup policy
}
```

`IDaemonConfig` üzerinde değil, `SavedDaemonConfig` (`~/.omnitron/config.json`) içinde üç ek örnek düzeyinde ayar saklanır: `webapp?: boolean` (Console sunucusunun otomatik olarak başlatılıp başlatılmayacağı), `releaseStore?: ReleaseStoreConfig` (S3 uyumlu yapıt deposu `{ endpoint, bucket, region?, forcePathStyle?, prefix?, ssh?, accessKey: SecretRef, secretKey: SecretRef }`) ve `storageRoots?: StorageRootPolicy` (`omnitron storage roots` tarafından kaydedilen, başlangıçta `OMNITRON_STORAGE_VM_ROOT`, `OMNITRON_STORAGE_BACKING_ROOT` ve `OMNITRON_STORAGE_SCRATCH_ROOT` ile tohumlanabilen, RPC tarafından görülebilen daemon ayarlarıyla asla birleştirilmeyen ve sanal modda yapılandırıldığında yönetilen master'larda [`ControllerMetricsStorage`](./observability.md#virtual-host-reserve-protection) özelliğini de etkinleştiren örneğe özgü dosya sistemi kimlikleri).

### Veritabanı yedekleme politikası {#database-backup-policy}

Diğer ayarları ve özel dosya izinlerini koruyarak bu alanı daemon'ın mevcut `config.json` dosyasıyla birleştirin:

```json
{
  "backups": {
    "databaseTimeoutMs": 1800000
  }
}
```

Değer, milisaniye cinsinden en fazla `86400000` (24 saat) olan pozitif bir tam sayıdır. Belirtilmezse 30 dakika seçilir. Aynı süre bütçesi; akışlar, sıkıştırma ve kalıcı dosya yayınlama dahil olmak üzere her yerel veya Docker PostgreSQL dökümünü (dump) ve geri yüklemesini kapsar. Geçersiz değerler, yedekleme RPC'si ve zamanlamalar kullanılabilir hale gelmeden önce başlangıcı reddeder. S3 nesne aktarımları ve Tor arşivleri bu ayarı kullanmaz.

Değiştirilmiş bir politikayı planlı bir yeniden başlatma veya gözden geçirilmiş bir [arka uç değişimi](./backend-handoff.md) yoluyla yükleyin. Etkin `databaseTimeoutMs` değerini ve son zamanlanmış geçişi `omnitron backup schedules --json` ile okuyun. Zaman aşımı sınırı, büyüyen bir arşivi yazmak için harcanan süreyi de içerir. Süre dolduğunda tanılama çıktısı aşamayı ve işlenen arşiv baytlarını raporlar. Bir gzip dökümü için bu sayı sıkıştırılmış bayt miktarıdır. PostgreSQL sıkıştırılmamış aktarım ilerlemesini ayrı olarak raporlar. Bütçeyi artırırken depolama alanında arşivin tamamı için yeterli yer bulunduğunu doğrulayın. Bir geri yükleme süresi dolmadan önce uygulanan SQL veritabanında kalabilir. Bkz. [yedekleme ve geri yükleme](./cli.md#backups).

#### Yerel veritabanlarını zamanlanmış dökümlerden hariç tutma {#scheduled-database-exclusions}

0.4.13 sürümü, daemon'ın `config.json` dosyasına `backups.scheduledDatabaseExclusions` alanını ekler. Bunu tam `project/stack/database` hedeflerinden oluşan bir listeye ayarlayın. `project/stack` adını taşıyan bir girdi, bu ana bilgisayardaki söz konusu stack içinde yer alan tüm PostgreSQL veritabanlarını kapsar. Örneğin, mevcut saatlik zamanlama diğer veritabanlarını korumaya devam ederken bir geliştirici yeniden üretilebilir bir önbelleği ve geçici (scratch) ortamı hariç tutabilir.

```json
{
  "backups": {
    "scheduledDatabaseExclusions": ["catalog/dev/cache", "catalog/scratch"]
  }
}
```

Belirtilmeyen veya boş bırakılan bir liste tüm uygun veritabanlarını dahil eder. Daemon politikayı başlangıçta zamanlanmış `all`, `full` ve tek veritabanı geçişlerine uygular. Kontrol düzlemi, daemon durumu ve diğer kaynak yedekleri normal kapsamlarını korur. Gözden geçirilmiş bir yeniden başlatma veya arka uç değişiminden sonra `omnitron backup schedules --json` yüklenen hariç tutmaları, kapsadıkları erişilebilir veritabanlarını ve her geçişte kaydedilen hariç tutmaları gösterir. Manuel yedekleme ve geri yükleme hâlâ kaydedilen veritabanı kaynağını kullanır. Zamanlanmış rotasyon, hariç tutulan bir veritabanına ait arşivleri saklar. Ayrıca kayıtlı kaynağı bir hariç tutma kuralıyla eşleşebilecek eski arşivleri de korur. Diğer veritabanları normal rotasyonlarını sürdürür.

## Çalışma zamanı DTO'ları (RPC tarafından döndürülen) {#runtime-dtos-returned-by-rpc}

Bu yapılar `omnitron status` JSON çıktısında ve web uygulaması verilerinde görünür.

### `ProcessInfoDto` {#processinfodto}

```typescript
interface ProcessInfoDto {
  name:       string;
  pid:        number | null;
  status:     'stopped' | 'starting' | 'online' | 'stopping' | 'errored' | 'crashed';
  cpu:        number;
  memory:     number;
  uptime:     number;
  restarts:   number;
  instances:  number;
  port:       number | null;
  mode:       'classic' | 'bootstrap';
  critical:   boolean;
  workspace?: RuntimeStackScope | null; // { project: string; stack: string } | null
  release?:   unknown;
  generation?: string;
  watch?:      SourceWatchReading;   // build state, attempt, accepted & sanitized issue
  processes?: SubProcessInfoDto[];   // bootstrap mode
}
```

### `DaemonStatusDto` {#daemonstatusdto}

```typescript
interface DaemonStatusDto {
  version:      string;
  pid:          number;
  uptime:       number;
  apps:         ProcessInfoDto[];
  totalCpu:     number;
  totalMemory:  number;
  daemonMemory?: number;
  appsMemory?:   number;
  execution?:   unknown;
  build?:       unknown;
}
```

### `AggregatedMetricsDto`, `AggregatedHealthDto`, `LogEntryDto`, `AppDiagnosticsDto` {#aggregatedmetricsdto-aggregatedhealthdto-logentrydto-appdiagnosticsdto}

`src/config/types.ts` içinde tanımlanmıştır — tam alan yapıları için oraya bakın (`AggregatedHealthDto.apps[name]` ayrıca isteğe bağlı `observedAt` alanını içerir). CLI ve web uygulaması bunları doğrudan tipli `DaemonClient` üzerinden tüketir.

## Doğrulama {#validation}

`defineSystem()`, modül yüklenirken `validateProcessTopology` kullanarak eşzamanlı olarak doğrulama yapar
(`@omnitron-dev/omnitron` ve `@omnitron-dev/omnitron/config` üzerinden de dışa aktarılır):

| Kontrol                                       | Fırlatılan Hata                                 |
| --------------------------------------------- | ----------------------------------------------- |
| `name` eksik veya string değil                | `DefineSystemError`                             |
| `processes` boş                               | `DefineSystemError('At least one process must be defined')` |
| Düz nesne olmayan veya numaralandırılamayan (non-enumerable) süreç tanımlayıcıları | `DefineSystemError` (`validateProcessTopology`) |
| `name` alanı olmayan süreç                    | `DefineSystemError('Every process must have a name')` |
| `module` alanı olmayan süreç                  | `DefineSystemError('Process X must have a module path')` |
| Yinelenen süreç adı                           | `DefineSystemError('Duplicate process name X')` |
| HTTP portu 1–65535 aralığında tam sayı değil  | `DefineSystemError('Process X has invalid HTTP port N')` |
| WebSocket portu 1–65535 aralığında tam sayı değil | `DefineSystemError('Process X has invalid WebSocket port N')` |
| `instances > 1` ile sabit HTTP/WS portu veya çakışan bağlama (bind) adresleri (`0.0.0.0`, `[::]`, kanonikleştirilmiş IPv6) | `DefineSystemError` (`validateProcessTopology`) |
| Geçersiz otomatik ölçeklendirme sınırları (`2 <= instances <= maxInstances` koşulunu sağlamalıdır) | `DefineSystemError` (`validateProcessTopology`) |
| `instances > 1` ile `activation: 'after-ready'`, eksik `hooks.prepare` veya `afterStart` ile birlikte kullanım | `DefineSystemError` (`validateProcessTopology`) |
| HTTP/WS portu olmayan bir süreçte `rateLimit` veya serileştirilemeyen (non-serializable) politika | `DefineSystemError` (`validateRateLimits`) |

Geçersiz yapılandırmalar `import('bootstrap.js')` aşamasında başarısız olur — daemon
hatayı yüzeye çıkarır ve uygulamayı `errored` olarak işaretler.

## Yükleyici davranışı {#loader-behaviour}

`loader.ts` içindeki `loadEcosystemConfig(cwd)` işlevi `omnitron.config.ts`,
`omnitron.config.js` ve `omnitron.config.mjs` dosyalarını **doğrudan `cwd` içinde** arar —
üst dizinlere doğru tarama yapmaz. `omnitron up` çalıştırıldığında çözümleme sırasıyla şunları kontrol eder:

1. Açıkça belirtilen `--config <path>`.
2. Proje kayıt defterinde açıkça belirtilen `--project <name>`.
3. `cwd` ile eşleşen kayıtlı proje (doğrudan `cwd` içindeki `omnitron.config.ts`).
4. İlk kayıtlı proje, ardından `loadEcosystemConfig(cwd)`.

Proje dizinindeki `omnitron.stacks.json` dosyasına kaydedilen kullanıcı tanımlı yığınlar,
`omnitron.config.ts` içindeki bildirimlerin altına birleştirilir (ad çakışmalarında `config.stacks`
önceliklidir). `@omnitron-dev/omnitron/config` ayrıca
`createOmnitronConfigSchema(z)` (`config/default.json` içindeki `omnitron` bloğu için Zod doğrulayıcısı),
`loadEcosystemConfigSafe`, `ECOSYSTEM_CONFIG_NOT_FOUND`, `DEFAULT_ECOSYSTEM`,
`DEFAULT_PORTS`, `CLI_VERSION` ve `DAEMON_SERVICE_ID` öğelerini de dışa aktarır.

`IEcosystemAppEntry` üzerindeki `cwd` alanı, uygulamayı tanımlayan
yapılandırmanın dizinine otomatik olarak ayarlanır — uygulama girdisi
içindeki göreli yollar daemon'ın çalışma dizinine göre değil, proje köküne
göre çözümlenir. Elle geçersiz kılma nadiren gerekir.

## Önerilen dizin yapısı {#recommended-layout}

:::filetree{title="my-monorepo/"}
- `omnitron.config.ts` — defineEcosystem({...})
- `apps/`
  - `api/`
    - `src/bootstrap.ts` — defineSystem({...})
    - `src/modules/http.module.ts`
    - `src/modules/worker.module.ts`
    - `config/default.json` — OmnitronAppConfig
    - `dist/bootstrap.js` — derlenmiş çıktı
  - `ingest/`
- `infra/`
  - `nginx/` — ağ geçidi yapılandırmaları (ecosystem.gateway tarafından referans alınır)
- `package.json`
:::

## Kaçınılması gereken pratikler {#anti-patterns}

- **Gizli bilgileri `omnitron.config.ts` içine koymak.** Bu dosya
  sürüm kontrolüne eklenir. `omnitron secret set` kullanın ve uygulama
  içinde `process.env` üzerinden okuyun.
- **Aynı uygulamada `bootstrap` ve `script` alanlarını karıştırmak.**
  Birini seçin: yeni kodlar için `bootstrap`, yalnızca eski klasik
  uygulamalar için `script`.
- **Yığınlar arasında port numaralarını sabit kodlamak.** Geliştirme (dev)
  ve hazırlık (staging) ortamlarının tek bir ana makinede bir arada
  çalışabilmesi için `portOffsets` kullanın.
- **`topology.expose` olmadan `instances > 1` kullanmak.** Havuz işçileri
  `expose` olmadan kardeş süreçlere görünmezdir. Ya bunu ekleyin ya da
  havuzu kaldırın.
- **Her yerde `critical: true` kullanmak.** Bu durumda herhangi bir çökme
  daemon'ı durdurur. `critical` seçeneğini yalnızca yokluğu dağıtımı
  gerçekten geçersiz kılan tek bir uygulama için ayırın.
- **Altyapı eklemek için `OmnitronAppConfig` kullanmak yerine
  `config/default.json` dosyasını elle düzenlemek.** Şema doğrulanır —
  bildirimsel (declarative) yaklaşım doğru yoldur.

## Etkileşimli SSH politikası {#interactive-ssh-policy}

`IDaemonConfig.terminal`, bir daemon'ı programatik olarak oluştururken veya başlatırken (`DaemonStartOptions`) `enabled`, `maxSessions`, `maxSessionsPerOwner`, `idleTimeoutMs`, `absoluteTimeoutMs` ve `disconnectTimeoutMs` alanlarını kabul eder. `omnitron.config.ts` dosyasından okunmaz. Bkz. [SSH politikası tablosu ve varsayılanlar](./terminal.md#session-lifetime-and-limits).


## Dosya çalışma alanı dışa aktarımları {#file-workspace-exports}

`~/.omnitron/config.json` içindeki `files`, düğüm başına yönetici dosya erişimini yapılandırır; bir proje ekosistemi ayarı değildir. Belirtilmezse `/` dosya sistemini daemon'ın işletim sistemi izinleri dahilinde dışa açar. Dışa aktarımları devre dışı bırakmak için `enabled: false` veya `roots: []` ayarlayın. Açıkça belirtilen bir `roots` dizisi, varsayılanı `{ id, label, path, readOnly? }` girdileriyle değiştirir. Yapılandırma örnekleri ve sınırlar için bkz. [Dosya çalışma alanı](./files.md#configure-access-per-node).

## Ayrıca bkz. {#see-also}

- [Mimari](./architecture.md) — bu yapılandırmaların neleri yönettiği
- [Daemon](./daemon.md) — kendi yapılandırması ve yaşam döngüsü
- [Orkestratör](./orchestrator.md) — başlatma sırasında `defineSystem`'ın neye
  dönüştüğü
- [Altyapı](./infrastructure.md) — `OmnitronAppConfig` derinlemesine inceleme
- [CLI](./cli.md) — bu yapılandırmayı okuyan komutlar
