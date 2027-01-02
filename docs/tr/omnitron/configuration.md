---
sidebar_position: 7
id: "tr/omnitron/configuration"
slug: "/tr/docs/omnitron/configuration"
title: "Yapılandırma"
description: "omnitron.config.ts, defineEcosystem() ve defineSystem() içindeki tüm alanlar."
locale: "tr"
canonicalId: "omnitron/configuration"
canonicalSha256: "1ccc3c62490236fa"
---

# Yapılandırma {#configuration}

Bir depo, [birçok yığına sahip bir projedir](./projects.md). Paylaşılan uygulama
tanımları için kök yapılandırmayı kullanın; ek yapılandırmalar, yeni projeler
oluşturmadan adlandırılmış yığınlar ekleyebilir.

Omnitron iki dosya tarafından yönlendirilir:

| Dosya | Amaç | İçe aktarmalar |
| ----- | ---- | -------------- |
| `omnitron.config.ts` (depo kökü) | **Ekosistem** — hangi uygulamaların bulunduğu, yığınlar, altyapı | `defineEcosystem({ ... })` |
| `apps/<name>/src/bootstrap.ts` (uygulama başına) | **Sistem** — uygulamanın hangi süreçleri çalıştırdığı | `defineSystem({ ... })` |

Ekosistem, veriyi veya bir fabrikayı `default` olarak dışa aktarır; bootstrap ise
sistem tanımını dışa aktarır. Ekosistem yükleyici seçilen proje dizininde önce
`omnitron.config.ts`, ardından `.js`, sonra `.mjs` dosyasını kontrol eder. Belirli
bir dosya `loadEcosystemConfigFile` ile seçilebilir. Daemon, başlatma sırasında
her uygulamanın bootstrap dosyasını okur.

`apps/omnitron/src/config/` (types.ts, define-ecosystem.ts, define-system.ts,
defaults.ts) dosyalarına göre doğrulanmıştır.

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

Süpervizör, izleme ve günlükleme bölümleri belirtilmediğinde varsayılan değerlerini kullanır.

### Fabrikalar ve güncel yapılandırma okumaları {#factories-and-fresh-configuration-reads}

Eşzamansız bir fabrika, derleme girdilerini çalışma zamanı gizli anahtarlarından ayırabilir:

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

Varsayılan aşama `runtime` aşamasıdır. Standart sürüm oluşturucu `release` aşamasını
sağlar; örnekteki belirteci (token) okuması gerekmez. Örnekte seçilen uygulamanın
yine de bir bootstrap, betik veya tam sürüm referansı bildirmesi gerekir. Derleme
girdileri ve içe aktarılan kayıtlar [kaynak kabulüne](./releases.md) dahil edilir.

Her okuma işlemi, gerçek dosyayı ve tüm yerel içe aktarma grafiğini yeni, kısa ömürlü
bir süreçte değerlendirir. Geçişli (transitive) bir içe aktarmayı değiştirmek bir
sonraki yeniden yüklemede etkili olur; önceki bir seçimden kalan ESM veya CommonJS
önbelleği tutulmaz. TypeScript, `import.meta.url`, `createRequire`, çağıran çalışma
dizini ve geçerli ortam olağan anlamlarını korur. Göreli uygulama yolları ardından
yapılandırma dizinine sabitlenir; açıkça belirtilen mutlak `cwd` ise korunur.

Fabrika; düz bildirimsel nesneler, diziler ve sonlu ilkel değerler döndürür.
İsteğe bağlı `undefined` değerleri korunur. Sonucun içindeki işlevler, erişimciler,
sınıf örnekleri, döngüler, semboller ve bigint değerleri sessizce kaldırılmak veya
dönüştürülmek yerine reddedilir. Çalıştırılabilir yaşam döngüsü kancalarını ekosistem
sonucuna değil `defineSystem` içine koyun. Bir fabrika, servis başlatmamalı veya
denetleyicinin `process.env` değerini değiştirmeye dayanmamalıdır: okuma işleminden
sonra süreci sonlanır. Yapılandırma, dosya sistemi ve ağ erişimine sahip güvenilir
çalıştırılabilir kod olmaya devam eder; bu yalıtım izinleri değil, güncelliği ve
yaşam süresini kontrol eder.

```typescript
import { loadEcosystemConfig, loadEcosystemConfigFile } from '@omnitron-dev/omnitron/config';

const config = await loadEcosystemConfig(projectDirectory, 'runtime', { timeoutMs: 30_000 });
const build = await loadEcosystemConfigFile(configFile, 'release', { timeoutMs: 30_000 });
```

`EcosystemLoadOptions.timeoutMs` varsayılan olarak 60 saniyedir ve on dakikaya kadar
pozitif bir değer kabul eder. Tanım ve ekosistem okumaları aynı alt süreç yaşam
döngüsünü kullanır: çağıran, sonucu ve sürecin çıkışını bekler; bir zaman aşımı
okuyucuyu sonlandırır ve üst süreç bağlantısının kesilmesi bekleyen eşzamansız
okumayı bitirir. Çıktı özeldir ve 1 MiB ile sınırlıdır; döndürülen veri 16 MiB ile
sınırlıdır. Hatalar sınırlı ve kimlik bilgileri gizlenmiş bir neden ile kök sebep
bilgisini korur. İçe aktarma çıktısı CLI JSON çıktısını kirletmez.

### Üst düzey alanlar — `IEcosystemConfig` {#top-level-fields--iecosystemconfig}

| Alan           | Tür                                                        | Zorunlu | Varsayılan                           |
| -------------- | ---------------------------------------------------------- | :-----: | ------------------------------------ |
| `project`      | `string`                                                   |         | —                                    |
| `apps`         | `IEcosystemAppEntry[]`                                     |    ✓    | —                                    |
| `stacks`       | `Record<StackName, IStackConfig>`                          |         | —                                    |
| `infrastructure` | `InfrastructureConfig`                                   |         | —                                    |
| `gateway`      | `{ port?, configDir?, image? }`                            |         | port `8080`, imaj `openresty/openresty:alpine` |
| `supervision`  | `{ strategy, maxRestarts, window, backoff }`               |         | one_for_one / 5 / 60 000 ms / expo (`defineEcosystem` içinde isteğe bağlı, çözümlenmiş `IEcosystemConfig` üzerinde doldurulur) |
| `monitoring`   | `{ healthCheck, metrics }`                                 |         | 15 sn / 5 sn (`defineEcosystem` içinde isteğe bağlı, çözümlenmiş `IEcosystemConfig` üzerinde doldurulur) |
| `logging`      | `{ level, maxSize, maxFiles, compress, databaseRetentionDays }` |         | info / 50 MB / 10 / true / 14 gün (`defineEcosystem` içinde isteğe bağlı, çözümlenmiş `IEcosystemConfig` üzerinde doldurulur) |

`StackName` türü `'dev' | 'test' | 'staging' | 'prod' | string` şeklindedir.

### `IEcosystemAppEntry` {#iecosystemappentry}

`apps[]` içindeki her girdi:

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
  internalServices?: InternalServicePlan; // owner-generated internal-group launch pins; forbidden in project input
}
```

| Alan            | Amaç                                                                      |
| --------------- | ------------------------------------------------------------------------- |
| `name`          | Benzersiz uygulama kimliği — her CLI komutu tarafından kullanılır         |
| `bootstrap`     | `cwd`'ye göreli veya mutlak kaynak ya da derlenmiş bootstrap yolu         |
| `script`        | Klasik bir `main.ts` yolu (eski tek süreçli uygulamalar)                  |
| `enabled`       | `false` değeri `startAll` sırasında atlar                                 |
| `critical`      | `maxRestarts` sınırını aşan çökmeler **daemon**'u durdurur                |
| `dependsOn`     | Bu uygulamayı başlatmadan önce bu uygulamaların sağlıklı (healthy) bildirmesini bekle |
| `env`           | Süreç ortamının üzerine birleştirilen uygulama düzeyi ortam değişkenleri  |
| `cwd`           | Göreli yollar için temel dizin; yapılandırmanın dizinine otomatik sabitlenir |
| `restartPolicy` | Ekosistem `supervision` ayarının uygulama bazında geçersiz kılınması (`afterExhaustion: 'manual' \| 'retry'` dahil) |
| `releaseFrom`   | Doğrulanmış bir üretici sürüm yapıtını içe aktaran `ReleaseArtifactReference` (`{ release, manifestSha256, app }`) |
| `releaseEntry` / `requestOnlyEntry` / `releaseRoot` | Sürüm destekli uygulamalar için derlenmiş giriş noktası, yalnızca istek doğrulama girişi ve kurulu sınır kökü |
| `startupTimeout`| Başarısız sayılmadan önce hazır el sıkışması (ready handshake) için azami ms (varsayılanlar: bootstrap alt süreçleri için `60_000` ms, klasik `script` uygulamaları için `30_000` ms) |
| `watch`         | Geliştirme modu dosya izleme: string=dizin; tam yapılandırma; veya `false` |
| `staticCheckoutFiles` | Yalnızca checkout tabanlı `omnitron sdk reattest` için uygun klasik `watch: false` uygulamalarındaki tam cwd-göreli izlenen statik tarayıcı varlıkları (`.css`, `.png`, `.jpg`/`.jpeg`, `.webp`, `.gif`, `.ico`, `.woff`, `.woff2`) |
| `internalServices` | Kurulu çalışanlar için sabitlenmiş yalıtılmış ağ konteyneri ve uç nokta meta verilerini taşıyan, sahip tarafından oluşturulan `InternalServicePlan`; proje yapılandırmasında sağlanırsa reddedilir |

Bir ekosistem girdisi tek bir uygulamayı tanımlar. Kopya sayılarını `processes[].instances`
ile tekil `defineSystem` süreç girdilerinde bildirin; klasik bir `script` girdisi
bir süreç başlatır. Uygulama genelinde bir `instances` geçersiz kılması yoktur.
Mevcut bir yapılandırmadaki birim dışı bir çarpan, istenenden daha az süreci
sessizce başlatmak yerine yaşam döngüsü değişikliklerinden önce reddedilir.
Çalışma zamanı havuzu yeniden boyutlandırması `omnitron scale <app> <count> --process <pool>`
komutunu kullanır ve bildirilen topolojiyi yeniden yazmaz.

### `AppReadinessConfig` {#appreadinessconfig}

`probes`, benzersiz olarak adlandırılmış 1–16 adet denetim içerir. `intervalMs` (1–300 saniye,
varsayılan 5 saniye) sonuçların yeniden kullanımını sınırlar; `timeoutMs` (100 ms–10 saniye, varsayılan
3 saniye) her bir HTTP denetimini sınırlar. HTTP yoklamaları `url`, isteğe bağlı başarılı
`expectedStatus` ve 1–16 adet tam JSON skaler alanı içeren isteğe bağlı `expect` bildirir.
Klasik uygulama başına bir nabız (heartbeat) yoklaması, `cwd` yoluna göreli `file`
ve `maxAgeMs` (1 saniye–24 saat) bildirir. Bu raporda birden fazla alan denetimini birleştirin.
Bootstrap uygulamaları tamamlanan işleri `hooks.onHealthCheck` üzerinden bildirir.
Bkz. [hazırlık ve heartbeat örnekleri](./diagnostics.md#classic-services-and-completed-work).

### `IWatchConfig` {#iwatchconfig}

```typescript
interface IWatchConfig {
  directory: string;        // relative to cwd or absolute
  include?:  string[];      // additional directories
  ignore?:   string[];      // whole path segments; merged with defaults
  debounce?: number;        // default 300 ms
}
```

Dosya sistemi izleyici (watcher) tam yol segmentlerini karşılaştırır: `['test']` bir test
dizinini hariç tutar; `['test/**']` bir glob değildir ve hiçbir segmentle eşleşmez. Varsayılanlar
`node_modules`, `dist`, `.git` ve test dizinlerini içerir. Bootstrap kaynak değişiklikleri,
çalışma alanı kütüphaneleri dahil olmak üzere derleyicinin içe aktarma grafiğini (import graph) kullanır. Her iki izleyici modu için
[geliştirme tarifine](./recipes.md) bakın.

İzleme (`watch`), paylaşılan bir sahip (owner) içindeki bir uygulama politikasıdır. Kurulu sürümler,
diğer uygulamalar geliştirme modunu kullansa bile hem izleyicilerden hem de kaynak derlemesinden
hariç tutulur. Bu sürümlerin `releaseRoot` değeri kurulu yürütme sınırını işaretler;
başlatma makbuzları (launch receipts) ve bütünlük denetimleri yine de dosyalarını doğrular. Sürüm kabulünü
atlatmak için bir kaynak girdisine `releaseRoot` eklemeyin.

`watch: false`, bir kaynak girdisi için otomatik yeniden derlemeyi ve yeniden başlatmayı bastırır;
açık bir yeniden başlatma işlemi yine de mevcut TypeScript kaynaklarını derler. İzlemeyi devre dışı bırakmak,
izleyicinin kapatılmasını (disposal) bekler ve kuyruktaki otomatik yeniden başlatmaları iptal eder. Etkinleştirmek ise,
devre dışı olduğu süre boyunca yapılan değişiklikleri başka bir düzenleme gerektirmeden uzlaştırır.

Bir yeniden başlatma işlemi uygulamayı durdurmaktayken uygulama açıkça yeniden tanımlanırsa,
birebir aynı yeniden tanımlamalar dahil olmak üzere önceki yeniden başlatma isteği iptal edilir.
Uygulama mevcut tanımıyla durdurulmuş olarak kalır; onu inceleyin ve açıkça
başlatın. Yalnızca genel izlemeyi devre dışı bırakmak, uygulamanın tanımı değişmediğinde halihazırda kabul edilmiş bir yeniden başlatmanın
tamamlanmasına izin verir.

Kurulu bir yığını (stack) durdurmak ve sürdürmek, doğrulanan sürümünü bu izleme politikasından
bağımsız olarak korur. Bu garantiler güncel bir yürütme sahibi (execution owner) gerektirir; yalnızca
denetleyiciyi (controller) güncellemek, daha eski bir sahip içinde halihazırda yüklenmiş olan izleyiciyi değiştiremez.

### `IStackConfig` {#istackconfig}

Bir yığın (stack), proje içinde bir ortamın kapsamını belirler. Açılış (boot) ve otomatik kurtarma,
etkinleştirilmiş yığınları bağımsız olarak kabul eder: yerel Docker kullanılabilirliği,
uzak bağlantıları veya harici altyapı kullanan yığınları engellemez. Sağlama (provisioning) hataları
etkilenen yığına bağlı kalır ve yığın, bir ila on beş dakika arasında kendi üstel geri çekilme (exponential backoff)
süresiyle yeniden dener. Çalışan ve bozulmuş (degraded) yığınlar uygulama gözetimi (supervision) altında kalır; kurtarma işlemi bunları toptan yeniden başlatmaz.

```typescript
interface IStackConfig {
  infrastructureOwnership?: 'stack' | 'controller' | 'external';
  managedOrigin?:      { project: string; stack: string };
  managedServiceGroups?: ReadonlyArray<{ app: string; service: string; group: string }>; // controller-generated allocation metadata for isolated internal groups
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
| ---- | ---- |
| `type` | `local` — tek ana makine; `remote` — tek uzak ana makine; `cluster` — çok düğümlü |
| `infrastructureOwnership` | `stack` (varsayılan) sağlama/göç (migration) işlemlerinin sahibidir; `controller`, üretilmiş ve sahip olmayan (non-owning) bir düğüm tahsisidir; `external`, açıkça yapılandırılmış mevcut hizmetleri kullanır |
| `managedOrigin` | `controller` tahsisleri için zorunlu kaynak proje/yığın bağlaması; hiçbir zaman bir proje temel adından (basename) çıkarsanmaz |
| `managedServiceGroups` | [Yalıtılmış dahili hizmet grupları](./infrastructure.md#isolated-internal-service-groups) için düğüm tahsislerine yayılan, denetleyici tarafından üretilmiş `{ app, service, group }` bağlamaları |
| `watch` | Yönetilen kaynak uygulamalar için varsayılan `true`; gerektiğinde açıkça devre dışı bırakın |
| `nodes` | `remote`/`cluster` için: `IStackNode` katılımcılarının listesi |
| `infrastructure` | Ekosistem `infrastructure` ayarının yığın bazında geçersiz kılınması |
| `settings` | Konteyner öneki, port kaydırmaları (offset), ortam değişkenleri, günlük düzeyi |
| `apps` | `'all'` veya açık liste — bu yığında hangi ekosistem uygulamalarının çalışacağı |
| `portRange` | Bu aralık içinde yığın hizmetleri için portları otomatik tahsis et |
| `serviceOverrides` | Bildirilen altyapının hizmet bazında geçersiz kılınması (`external`, `docker`, `bareMetal`, `startupTimeout`, `critical: true`, `internalProbeAuth: 'basic' \| 'digest'`, `disabled`) |
| `capacity` | `omnitron topology capacity` ve sıralı dağıtım (rolling-deployment) duraklatma kabulü tarafından kullanılan isteğe bağlı `StackCapacity` (`apps`, `peakConnections`, `peakRequestsPerSecond`, `connectionsPerNode`, `requestsPerSecondPerNode`, `headroomPercent`, `reserveNodes`, isteğe bağlı `monthlyCostPerHost`) |
| `release` | `StackReleaseRequirements`: `mode`, `requiredGates`, `requiredProducerGates`, `requireOnRemote`, `verifiedOn`, `attest?: { provision?: boolean }` |
| `installedHandoff` | Alıcı yerelinde doğrulanmış sürüm kurulum işaretçileri (asla devir (handoff) RPC üzerinden sağlanmaz) |

Sahip olmayan (non-owning) modlar yalnızca yerel uygulama tahsisleri için geçerlidir. Açık uygulama bağlantı ayarlarını korurlar, yığın düzeyindeki altyapı bildirimlerini ve `serviceOverrides` ayarlarını reddederler ve diğer yığınlara ait olabilecek ekosistem altyapı varsayılanlarını yok sayarlar. Gereksinim keşfi, bir düğüme yedek hizmetler oluşturma veya bunların göçlerini (migrations) çalıştırma yetkisi vermez. Bkz. [altyapı sahipliği](./infrastructure.md#infrastructure-ownership).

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

Her uzak düğüm kendi omnitron daemon'ını (genellikle
**slave** olarak) çalıştırır. Master daemon, `OmnitronSync` hizmeti üzerinden
durum çoğaltmasını (state replication) koordine eder.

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

Port kaydırmaları (port offsets), `dev` ve `staging` yığınlarını aynı ana makinede
yan yana çalıştırmanıza olanak tanır:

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
| -------- | -------- |
| `one_for_one` | Yalnızca çöken uygulamayı yeniden başlatır; diğerleri devam eder |
| `one_for_all` | Biri çöktüğünde tüm uygulamaları yeniden başlatır (atomik yığın yeniden başlatma) |
| `rest_for_one` | Çöken uygulamayı ve ondan sonra başlatılan her uygulamayı yeniden başlatır (basamaklı onarım) |

Varsayılanlar: `one_for_one` / `5` yeniden başlatma / `60 000` ms pencere /
üstel geri çekilme (exponential backoff) `{ initial: 1 000, max: 30 000, factor: 2 }`.

### `monitoring` {#monitoring}

```typescript
monitoring: {
  healthCheck: { interval: 15_000, timeout: 5_000 },
  metrics:     { interval: 5_000, historyMaxAge: '7d' },
  // alertSink?: { app: string; service: string; method: string; host?: string }
}
```

| Alan | Etki |
| ---- | ---- |
| `healthCheck.interval` | Yoklamaların ne sıklıkla çalışacağı (varsayılan 15 sn) |
| `healthCheck.timeout` | Yoklama başına zaman aşımı sınırı (varsayılan 5 sn) |
| `metrics.interval` | Örnekleme sıklığı (varsayılan 5 sn) |
| `metrics.historyMaxAge` | Kalıcı geçmiş süresi (varsayılan `7d`); süreyi Titan doğrular. Sanal `storageRoots` kullanan yönetilen master düğümlerde `ControllerMetricsStorage`, ana makine rezervlerini korur ve arşiv sıklığını uyarlar ([gözlemlenebilirlik](./observability.md#virtual-host-reserve-protection)) |
| `metrics.retention` | Eski sayısal ayar; kalıcı depoyu kontrol etmez |
| `alertSink` | Daemon uyarıları için isteğe bağlı Netron teslimat hedefi `{ app, service, method, host? }` |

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

`maxSize` ve `maxFiles`, diskteki döndürülen (rotated) **dosyaları** sınırlar.
`databaseRetentionDays` ise **tabloyu** sınırlar — farklı bir hata moduna sahip
farklı bir depolama alanıdır ve bu ayar var olana kadar tablonun hiçbir sınırı yoktu:
geliştirme ana makinesi 13 GB `logs` boyutuna ulaşmıştı. İki hafta, hafta sonundan kalan
bir olayı araştırmak için yeterince uzun ve tablonun diskteki en büyük öğe olmaktan
çıkması için yeterince kısadır.

Saklama süresi (retention) satırları siler; dosyayı küçültmez. Postgres serbest kalan
sayfaları tablonun içinde tutar ve yeniden kullanır; bu nedenle büyümüş bir tablo diskte
büyük kalmaya devam eder — `doctor` bunu ayrı olarak `db.bloated` biçiminde raporlar ve alanı
`VACUUM FULL` veya `pg_repack` ile geri kazanmanızı söyler. Canlı satır sayısından
çok daha büyük bir `logs` tablosu, saklama politikasının çalıştığı ve alanın yalnızca işletim sistemine geri verilmediği anlamına gelir.

Daemon, aldığı yapılandırmada bu anahtar bulunmadığında saklamayı **kapalı** duruma getirir — toplayıcı (collector)
içinde seçilen yanlış bir varsayılan, kimsenin silinmesini istemediği geçmişi silebilir. Normal yolla yüklenen
yapılandırmalar yukarıdaki varsayılanı taşır; elle oluşturulanlar ise taşımaz.

Uygulama bazlı geçersiz kılmalar `IAppDefinition.observability.logging` içinde yer alır
(aşağıdaki `defineSystem` bölümüne bakın).

### `gateway` {#gateway}

```typescript
gateway: {
  port:      8080,
  configDir: 'infra/nginx',
  image:     'openresty/openresty:alpine',
}
```

Yapılandırıldığında Omnitron, yığın başına bir OpenResty/Lua ağ geçidi (gateway)
konteyneri sağlar — ters vekil (reverse proxy), bakım modu (Redis üzerinden
yönetilen), hız sınırlama (rate limiting), gelecekteki PoW captcha.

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

| Alan             | Tür                                                                                                                                 | Zorunlu |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------- | :-----: |
| `name`           | `string`                                                                                                                            |    ✓    |
| `version`        | `string`                                                                                                                            |    ✓    |
| `processes`      | `IProcessEntry[]` — ≥ 1 içermelidir                                                                                                 |    ✓    |
| `requires`       | `IAppRequirements` *(kullanımdan kaldırıldı; `config/default.json` içinde `omnitronConfig.infrastructure` kullanın)*                |         |
| `auth`           | Uygulama düzeyinde kimlik doğrulama yöneticisi / JWT yapılandırması                                                                 |         |
| `config`         | `{ sources?, envPrefix? }`                                                                                                          |         |
| `shutdown`       | `{ timeout?, priority?, drainConnections? }`                                                                                       |         |
| `hooks`          | `beforeCreate`, `afterCreate`, `beforeStart`, `afterStart`, `beforeStop`, `afterStop`, `onHealthCheck`                              |         |
| `omnitronConfig` | `OmnitronAppConfig` — bildirimsel altyapı (veritabanı, redis, s3, özel servisler)                                                   |         |
| `env`            | `Record<string, string>`                                                                                                            |         |
| `cwd`            | `string`                                                                                                                            |         |
| `observability`  | `{ metrics?, tracing?, logging? }`                                                                                                  |         |

### `IProcessEntry` — `defineSystem` yapısının kalbi {#iprocessentry--the-heart-of-definesystem}

Her girdi tam olarak bir fork (veya `instances > 1` olduğunda N fork'luk bir havuz)
hâline gelir.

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

- `expose: true` — Omnitron, bu süreçteki `@Service` üst verilerini otomatik
  olarak keşfeder ve uygulamanın özel Netron bağlamına bir proxy kaydeder.
  Havuzlar yük dengelemeli dağıtım kullanır; singleton'lar mevcut alt
  süreçlerini takip eder.
- `access: [...]` — Bu sürecin ihtiyaç duyduğu Netron servis adlarının listesi.
  Bootstrap, `createToken('topology:{ServiceName}')` altında DI içine
  proxy'ler enjekte eder.

Servis adları tek bir uygulama başlatımı içinde çözümlenir. Başka bir projedeki
veya yığındaki özdeş adlar bağımsızdır; tek bir uygulama içindeki yinelenen
sağlayıcılar başlatmayı başarısız kılar. Bkz.
[uygulama servis izolasyonu](./topology.md#application-service-isolation).

`access`, enjekte edilen kardeş proxy'leri bildirir. Tek bir uygulamadaki
süreçler, o uygulamanın özel servis ad alanını paylaşır. Bu kardeşler arasında
işletim sistemi izolasyonu veya metot bazlı yetkilendirme oluşturmaz.

#### Aktarım katmanları {#transports}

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

Netron'u bu belirli süreçten söz konusu protokoller üzerinden sunmak için
`transports.http.port` veya `.websocket.port` değerlerini ayarlayın.

#### Ölçeklendirme (havuz modu, `instances > 1`) {#scaling-pool-mode-instances--1}

```typescript
scaling: {
  strategy:        'auto' | 'fixed',
  maxInstances:    10,         // default: instances * 4
  targetCPU:       70,         // default: 70 (% per instance)
  targetMemory:    80,         // default: 80 (% heap)
  queueThreshold:  100,        // default: 10 pending RPC calls before scale-up
  cooldownPeriod:  60_000,     // default: 30_000 ms
}
```

`auto` stratejisi `titan-pm` otomatik ölçeklendiricisini kullanır — orkestratör
hedeflere göre worker ekler veya çıkarır (belirtilmediğinde varsayılan değerler:
`maxInstances: instances * 4`, `targetCPU: 70`, `targetMemory: 80`,
`queueThreshold: 10` ve `cooldownPeriod: 30_000`). `fixed` ise yükten bağımsız
olarak bildirilen `instances` sayısını korur.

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

`auth: false` açıkça devre dışı bırakır; belirtilmezse uygulamanın kimlik
doğrulama ayarını devralır.

### `OmnitronAppConfig` — bildirimsel altyapı (uygulama bazlı `config/default.json`) {#omnitronappconfig--declarative-infrastructure-per-app-configdefaultjson}

`bootstrap.ts` içinde değil, `config/default.json` dosyasında `omnitron`
anahtarının altında yer alır:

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

| Alan              | Tür                                                                                                                                                                             |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `database`        | `boolean \| { dialect?, pool?, extensions?, dedicated? }` (`dedicated` okunmaz; her uygulama yığının paylaşılan PostgreSQL konteynerinde kendi veritabanını alır)               |
| `redis`           | `boolean \| { prefix?, dedicated? }` (`dedicated` okunmaz; her uygulama atanmış bir DB indeksiyle yığının Redis konteynerini paylaşır)                                         |
| `s3`              | `boolean \| { bucket?, quota? }`                                                                                                                                                |
| `services`        | `{ discovery?, notifications?, pricing? }`                                                                                                                                      |
| `infrastructure`  | `Record<string, IServiceRequirement>` — özel konteynerler                                                                                                                       |

`services`, daemon'ın sağladığı altyapı yerine sizin için bağladığı paylaşılan
yetenekleri etkinleştirir:

| Bayrak | Ne bağlar |
| ---- | ------------- |
| `discovery` | Uygulamayı servis keşfine kaydeder |
| `notifications` | Uygulamayı bildirimler Redis veritabanına bağlar |
| `pricing` | `pricingRedis` (ana bilgisayar, bağlantı noktası, parola ve **pricing uygulamasının kendi Redis veritabanı indeksi**) bilgisini enjekte eder; böylece bu uygulama fiyat verilerini RPC üzerinden istemek yerine doğrudan kaynağından okuyabilir |

`pricing`, varlığını bilmeye değer olan bayraktır: tasarım gereği uygulamalar
arası çalışır, veritabanı indeksi sizin tarafınızdan yazılmak yerine daemon
tarafından tahsis edilir ve başka hiçbir mekanizma bir uygulamaya başka bir
uygulamanın Redis'ine bağlantı sağlamaz.

Omnitron bunları okur, eksik altyapıyı sağlar ve çözümlenmiş ortam
değişkenlerini (`DATABASE_URL`, `REDIS_URL`, `SEARCH_URL`) başlatma sırasında
uygulamaya enjekte eder. Uygulama hiçbir zaman altyapı adreslerini koda gömmez.

→ Tam başvuru kaynağı: [Altyapı](./infrastructure.md).

### Yaşam döngüsü kancaları {#lifecycle-hooks}

Uygulama ve süreç düzeyindeki `hooks` aynı yapıya sahiptir:

```typescript
hooks: {
  beforeCreate?: () => Promise<void>;
  afterCreate?:  (app: any, RootModule?: ModuleConstructor) => Promise<void>;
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

Süreç düzeyindeki kancalar uygulama düzeyindekileri geçersiz kılar. Sınıf modülü
girdileri için (adlandırılmış dışa aktarımlar dâhil), `afterCreate(app, RootModule)`
işlevi `Application.create` metoduna geçirilen yüklenmiş `ModuleConstructor`
sınıfını birebir alır; böylece worker'a özgü bağlamalar ve
[`@omnitron-dev/omnitron/storage-bootstrap`](./infrastructure.md#storage-roots-and-batch-reservations)
çift paketleme (double-bundle) uyuşmazlıkları olmadan aynı sınıf kimliğini paylaşır
(factory veya namespace geri dönüşlerinde bulunmaz; mevcut tek argümanlı
`afterCreate(app)` kancaları uyumlu kalmaya devam eder). Şema tutarlılık
kontrolleri için `beforeStart`, etkinleştirmeyi doğrulanmış worker ve yoklama
(probe) hazırlığına bağlamak için (tek örnekli süreçlerde `afterStart` yerine
`activation: 'after-ready'` ile; herhangi bir süreç `activation` bildirdiğinde
varsayılan `shutdown.timeout` değeri `15_000` ms / `PREPARED_SHUTDOWN_MS` olur)
`prepare`, önbellek ön yüklemesi için `afterStart`, sağlık yoklamasına özel
kontroller sunmak için `onHealthCheck` kullanın. İzole bir servis grubuna
atanan kurulu bootstrap worker'ları ayrıca doğrulanmış `InstalledRuntimeContext`
(`@omnitron-dev/omnitron/runtime` içindeki `RUNTIME_CONTEXT`) üzerinde
`observeInternalGroup?: (group: string) => Promise<RuntimeInternalGroupObservation>`
işlevini alır; bu işlev sabitlenmiş servis durumunu ve `workersReady: boolean`
değerini döndürerek arka plan işlerinin onaylanmış eş worker'ları beklemesine
olanak tanır. Eyleme geçirilebilir `message` değerlerine sahip adlandırılmış
`checks` döndürün: `details` gibi keyfi alanlar süreç sağlık sözleşmesinin
parçası değildir. Daemon, kontrol adlarını ve mesajlarını hem CLI hem de Console
için korur. Bkz. [alan hazırlığı](./diagnostics.md#domain-readiness).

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

Özel rotalar, aynı HTTP aktarım katmanı üzerinde Netron ile sunulan servislerin
yanında yer alır.

## Daemon yapılandırması — `IDaemonConfig` (proje yapılandırması değildir) {#daemon-config--idaemonconfig-not-project-config}

Daemon'ın kendi yapılandırması — yollar, bağlantı noktaları, rol, küme, gizli
anahtarlar, sağlık izleyicisi — `omnitron.config.ts` içinde **yer almaz**.
Varsayılanlar yerleşiktir (bkz. [Daemon / yapılandırma varsayılanları](./daemon.md#daemon-configuration)).
Desteklenen örnek politikasını `~/.omnitron/config.json` (veya seçilen
`OMNITRON_HOME`) içinde kalıcı hâle getirin. CLI bayrakları ve ortam
değişkenleri yalnızca açıkça sundukları ayarları geçersiz kılar. Bunlar canlı
değişiklikler değil, başlangıç ayarlarıdır.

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
  files?:            { enabled?: boolean; roots?: Array<{ id: string; label: string; path: string; readOnly?: boolean; protectedPaths?: string[] }> };
  healthMonitor?: { intervalMs?, concurrency?, offlineTimeoutMs?, startupTimeoutMs?, ...retentionDays? }; // intervalMs defaults to 60 000 ms in DEFAULT_DAEMON_CONFIG
  applicationReadiness?: Record<string, AppReadinessConfig>; // qualified app names, HTTP fallback
  backups?: { databaseTimeoutMs?: number; scheduledDatabaseExclusions?: string[] };
  terminal?: Partial<TerminalPolicy>; // programmatic IDaemonConfig startup policy
}
```

Doğrudan `IDaemonConfig` üzerinde değil, `SavedDaemonConfig`
(`~/.omnitron/config.json`) içinde üç ek örnek düzeyi ayar saklanır:
`webapp?: boolean` (Console sunucusunun otomatik olarak başlatılıp
başlatılmayacağı), `releaseStore?: ReleaseStoreConfig` (S3 uyumlu yapay nesne
deposu `{ endpoint, bucket, region?, forcePathStyle?, prefix?, ssh?, accessKey: SecretRef, secretKey: SecretRef }`)
ve `storageRoots?: StorageRootPolicy` (`omnitron storage roots` tarafından
kaydedilen örnek yerel dosya sistemi kimlikleri; başlangıçta
`OMNITRON_STORAGE_VM_ROOT`, `OMNITRON_STORAGE_BACKING_ROOT` ve
`OMNITRON_STORAGE_SCRATCH_ROOT` üzerinden beslenebilir, RPC ile görünür daemon
ayarlarıyla asla birleştirilmez ve sanal modda yapılandırıldığında yönetilen ana
düğümlerde [`ControllerMetricsStorage`](./observability.md#virtual-host-reserve-protection)
bileşenini de etkinleştirir).

### Veritabanı yedekleme politikası {#database-backup-policy}

Diğer ayarları ve özel dosya izinlerini koruyarak bu alanı daemon'ın mevcut
`config.json` dosyasına birleştirin:

```json
{
  "backups": {
    "databaseTimeoutMs": 1800000
  }
}
```

Değer milisaniye cinsinden pozitif bir tam sayıdır ve en fazla `86400000`
(24 saat) olabilir. Belirtilmezse 30 dakika seçilir. Aynı süre bütçesi, akışlar,
sıkıştırma ve kalıcı dosya yayımı dâhil olmak üzere her yerel veya Docker
PostgreSQL döküm ve geri yükleme işlemini kapsar. Geçersiz değerler, yedekleme
RPC'si ve zamanlamalar kullanılabilir hâle gelmeden başlatmayı reddeder. S3 nesne
aktarımları ve Tor arşivleri bu ayarı kullanmaz.

Değiştirilen bir politikayı planlı bir yeniden başlatma veya gözden geçirilmiş
bir [arka uç değişimi](./backend-handoff.md) aracılığıyla yükleyin. Etkin
`databaseTimeoutMs` değerini ve son zamanlanmış geçişi
`omnitron backup schedules --json` ile okuyun. Zaman sınırı, büyüyen bir arşivi
yazmak için harcanan süreyi de içerir. Süre dolduğunda tanılama, aşamayı ve
işlenen arşiv baytlarını raporlar. Bir gzip dökümü için bu sayı sıkıştırılmış
bayt miktarıdır. PostgreSQL, sıkıştırılmamış aktarım ilerlemesini ayrı olarak
raporlar. Süre bütçesini artırırken depolama alanında tüm arşiv için yer
bulunduğunu doğrulayın. Bir geri yüklemenin süresi dolmadan önce uygulanan SQL,
veritabanında kalabilir. Bkz. [yedekleme ve geri yükleme](./cli.md#backups).

#### Yerel veritabanlarını zamanlanmış dökümlerden hariç tutma {#scheduled-database-exclusions}

0.4.13 sürümü, daemon'ın `config.json` dosyasına
`backups.scheduledDatabaseExclusions` alanını ekler. Bunu tam
`project/stack/database` hedeflerinden oluşan bir listeye ayarlayın.
`project/stack` biçimindeki bir girdi, bu ana bilgisayardaki söz konusu yığında
bulunan her PostgreSQL veritabanını kapsar. Örneğin bir geliştirici, mevcut
saatlik zamanlama diğer veritabanlarını korumaya devam ederken yeniden
üretilebilir bir önbelleği ve geçici bir çalışma ortamını hariç tutabilir.

```json
{
  "backups": {
    "scheduledDatabaseExclusions": ["catalog/dev/cache", "catalog/scratch"]
  }
}
```

Belirtilmeyen veya boş bir liste tüm uygun veritabanlarını dâhil eder. Daemon bu
politikayı başlangıçta zamanlanmış `all`, `full` ve tek veritabanı geçişlerine
uygular. Kontrol düzlemi, daemon durumu ve diğer kaynak yedeklemeleri normal
kapsamlarını korur. Gözden geçirilmiş bir yeniden başlatma veya arka uç
değişiminin ardından `omnitron backup schedules --json`, yüklenen hariç tutmaları,
kapsadıkları erişilebilir veritabanlarını ve her geçiş tarafından kaydedilen
hariç tutmaları gösterir. Manuel yedekleme ve geri yükleme hâlâ kaydedilen
veritabanı kaynağını kullanır. Zamanlanmış rotasyon, hariç tutulan bir
veritabanına ait arşivleri saklar. Ayrıca kaydedilen kaynakları bir hariç
tutmayla eşleşebilecek durumdaki daha eski arşivleri de korur. Diğer
veritabanları normal rotasyonlarını sürdürür.

## Çalışma Zamanı DTO'ları (RPC tarafından döndürülen) {#runtime-dtos-returned-by-rpc}

Bu veri yapıları `omnitron status` JSON çıktısında ve web
uygulaması verilerinde yer alır.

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

`src/config/types.ts` içinde tanımlanmıştır — tam alan
yapıları için oraya bakın (`AggregatedHealthDto.apps[name]` ayrıca isteğe bağlı `observedAt` alanını da içerir). CLI ve web uygulaması bunları doğrudan tipli `DaemonClient` üzerinden tüketir.

## Doğrulama {#validation}

`defineSystem()`, modül yüklemesi sırasında `validateProcessTopology` kullanarak eşzamanlı olarak doğrulama yapar
(ayrıca `@omnitron-dev/omnitron` ve `@omnitron-dev/omnitron/config` paketlerinden de dışa aktarılır):

| Kontrol                                       | Fırlatılan Hata                                 |
| --------------------------------------------- | ----------------------------------------------- |
| `name` eksik veya string değil                | `DefineSystemError`                             |
| `processes` boş                               | `DefineSystemError('At least one process must be defined')` |
| Düz (plain) veya numaralandırılabilir (enumerable) olmayan süreç tanımlayıcıları | `DefineSystemError` (`validateProcessTopology`) |
| `name` alanı olmayan süreç                    | `DefineSystemError('Every process must have a name')` |
| `module` alanı olmayan süreç                  | `DefineSystemError('Process X must have a module path')` |
| Yinelenen süreç adı                           | `DefineSystemError('Duplicate process name X')` |
| HTTP portu 1–65535 arasında tam sayı değil    | `DefineSystemError('Process X has invalid HTTP port N')` |
| WebSocket portu 1–65535 arasında tam sayı değil | `DefineSystemError('Process X has invalid WebSocket port N')` |
| `instances > 1` ile sabit HTTP/WS portu veya çakışan bağlama adresleri (`0.0.0.0`, `[::]`, kurallı IPv6) | `DefineSystemError` (`validateProcessTopology`) |
| Geçersiz otomatik ölçeklendirme sınırları (`2 <= instances <= maxInstances` koşulunu sağlamalıdır) | `DefineSystemError` (`validateProcessTopology`) |
| `instances > 1` ile birlikte `activation: 'after-ready'`, eksik `hooks.prepare` veya `afterStart` ile birleştirilmiş kullanım | `DefineSystemError` (`validateProcessTopology`) |
| HTTP/WS portu olmayan bir süreçte `rateLimit` veya serileştirilemeyen ilke | `DefineSystemError` (`validateRateLimits`) |

Geçersiz yapılandırmalar `import('bootstrap.js')` aşamasında başarısız olur — daemon
hatayı yüzeye çıkarır ve uygulamayı `errored` olarak işaretler.

## Yükleyici davranışı {#loader-behaviour}

`loader.ts` içindeki `loadEcosystemConfig(cwd)`, `omnitron.config.ts`,
`omnitron.config.js` ve `omnitron.config.mjs` dosyalarını **doğrudan `cwd` içinde** arar —
üst dizinlere doğru tırmanmaz. `omnitron up` çalıştırıldığında çözümleme sırası şu kontrolleri yapar:

1. Açıkça belirtilen `--config <path>`.
2. Proje kayıt defterinde açıkça belirtilen `--project <name>`.
3. `cwd` ile eşleşen kayıtlı proje (doğrudan `cwd` içinde `omnitron.config.ts`).
4. İlk kayıtlı proje, ardından `loadEcosystemConfig(cwd)`.

Proje dizinindeki `omnitron.stacks.json` dosyasına kaydedilen kullanıcı tanımlı yığınlar (stack),
`omnitron.config.ts` bildirimlerinin altına birleştirilir (ad çakışmalarında `config.stacks`
önceliklidir). `@omnitron-dev/omnitron/config` ayrıca
`createOmnitronConfigSchema(z)` (`config/default.json` içindeki `omnitron` bloğu için Zod doğrulayıcısı),
`loadEcosystemConfigSafe`, `ECOSYSTEM_CONFIG_NOT_FOUND`,
`DEFAULT_ECOSYSTEM`, `DEFAULT_PORTS`, `CLI_VERSION` ve `DAEMON_SERVICE_ID` öğelerini de dışa aktarır.

`IEcosystemAppEntry` üzerindeki `cwd` alanı, uygulamayı bildiren
yapılandırmanın dizinine otomatik olarak ayarlanır — uygulama girdisindeki göreli yollar
daemon'ın çalışma dizinine değil, proje köküne göre çözümlenir. Elle geçersiz kılma nadiren gerekir.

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
  - `nginx/` — ağ geçidi yapılandırmaları (ecosystem.gateway tarafından referans verilir)
- `package.json`
:::

## Kaçınılması gereken yaklaşımlar (Anti-patterns) {#anti-patterns}

- **Gizli bilgileri `omnitron.config.ts` içine koymak.** Bu dosya
  depoya (commit) eklenir. `omnitron secret set` kullanın ve uygulama içinden
  `process.env` aracılığıyla okuyun.
- **Aynı uygulamada `bootstrap` ve `script` alanlarını karıştırmak.** Birini seçin:
  yeni kodlar için `bootstrap`, yalnızca eski klasik uygulamalar için
  `script`.
- **Yığınlar arasında port numaralarını sabit kodlamak.** Geliştirme (dev) / hazırlık (staging)
  ortamlarının aynı ana makinede bir arada bulunabilmesi için `portOffsets` kullanın.
- **`topology.expose` olmadan `instances > 1` kullanmak.** Havuz çalışanları (pool workers)
  `expose` olmadan kardeş süreçlere görünmez. Ya ekleyin ya da
  havuzu kaldırın.
- **Her yerde `critical: true` kullanmak.** Bu durumda tükenen herhangi bir yeniden başlatma döngüsü
  uygulamayı `crashed` olarak işaretler ve denetleyicisine (supervisor) durumu yükseltir (daemon'ı veya ilgisiz
  uygulamaları sonlandırmadan `one_for_all` / `rest_for_one` altında kardeş alt süreçleri sonlandırır). `critical`
  seçeneğini yalnızca yokluğu yığını gerçekten geçersiz kılan süreçler veya uygulamalar için saklayın.
- **`OmnitronAppConfig` kullanmak yerine altyapı eklemek için `config/default.json` dosyasını elle düzenlemek.**
  Şema doğrulanmaktadır — bildirimsel (declarative) yaklaşım doğru yoldur.

## Etkileşimli SSH ilkesi {#interactive-ssh-policy}

`IDaemonConfig.terminal`, bir daemon programatik olarak (`DaemonStartOptions`) oluşturulurken veya başlatılırken `enabled`, `maxSessions`, `maxSessionsPerOwner`, `idleTimeoutMs`, `absoluteTimeoutMs` ve `disconnectTimeoutMs` alanlarını kabul eder. Bu ayarlar `omnitron.config.ts` dosyasından okunmaz. Bkz. [SSH ilke tablosu ve varsayılanlar](./terminal.md#session-lifetime-and-limits).


## Dosya çalışma alanı dışa aktarımları {#file-workspace-exports}

`~/.omnitron/config.json` içindeki `files`, düğüm başına yönetici dosya erişimini yapılandırır; bir proje ekosistemi ayarı değildir. Belirtilmezse `/` dosya sistemini daemon'ın işletim sistemi izinleri dahilinde dışa açar. Dışa aktarımları devre dışı bırakmak için `enabled: false` veya `roots: []` ayarlayın. Açıkça belirtilen bir `roots` dizisi, varsayılanın yerine `{ id, label, path, readOnly?, protectedPaths? }` girdilerini koyar (kök başına köke göreli en fazla 128 korumalı yol). Yapılandırma örnekleri ve sınırlar için bkz. [Dosya çalışma alanı](./files.md#configure-access-per-node).

## Ayrıca bkz. {#see-also}

- [Mimari](./architecture.md) — bu yapılandırmaların neleri yönettiği
- [Daemon](./daemon.md) — kendi yapılandırması ve yaşam döngüsü
- [Orkestratör](./orchestrator.md) — `defineSystem` başlatma anında
  neye dönüşür
- [Altyapı](./infrastructure.md) — `OmnitronAppConfig` derinlemesine inceleme
- [CLI](./cli.md) — bu yapılandırmayı okuyan komutlar
