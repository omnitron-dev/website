---
sidebar_position: 7
id: "tr/omnitron/configuration"
slug: "/tr/docs/omnitron/configuration"
title: "Yapılandırma"
description: "omnitron.config.ts, defineEcosystem() ve defineSystem() için tüm alanlar."
locale: "tr"
canonicalId: "omnitron/configuration"
canonicalSha256: "9583dafb299a4363"
---

# Yapılandırma {#configuration}

Tek bir depo, [birden fazla yığına sahip tek bir projedir](./projects.md). Paylaşılan uygulama tanımları için kök yapılandırmayı kullanın; ek yapılandırmalar yeni projeler oluşturmadan adlandırılmış yığınlar (stack) ekleyebilir.

Omnitron iki dosya tarafından yönetilir:

| Dosya | Amaç | İçe Aktarımlar |
| ---- | ------- | ------- |
| `omnitron.config.ts` (depo kökü) | **Ekosistem** — hangi uygulamaların bulunduğu, yığınlar, altyapı | `defineEcosystem({ ... })` |
| `apps/<name>/src/bootstrap.ts` (uygulama bazlı) | **Sistem** — uygulamanın hangi süreçleri çalıştırdığı | `defineSystem({ ... })` |

Ekosistem `default` olarak veri veya bir fabrika fonksiyonu dışa aktarır; bootstrap ise kendi sistem tanımını dışa aktarır. Ekosistem yükleyici seçilen proje dizininde önce `omnitron.config.ts`, ardından `.js`, ardından `.mjs` dosyasını arar. `loadEcosystemConfigFile` ile belirli bir dosya doğrudan seçilebilir. Arka plan servisi (daemon), başlatma sırasında her uygulamanın bootstrap dosyasını okur.

`apps/omnitron/src/config/` (types.ts, define-ecosystem.ts, define-system.ts, defaults.ts) ile doğrulanmıştır.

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

Denetleyici (supervisor), izleme (monitoring) ve günlükleme (logging) yapılandırma bölümleri belirtilmediğinde varsayılan değerlerini kullanır.

### Fabrika fonksiyonları ve taze yapılandırma okumaları {#factories-and-fresh-configuration-reads}

Asenkron bir fabrika fonksiyonu, derleme girdilerini çalışma zamanı gizli anahtarlarından ayırabilir:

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

`runtime` varsayılan aşamadır. Standart sürüm oluşturucu (release builder) `release` değerini sağlar; örnekteki belirteci (token) okumasına gerek yoktur. Örnekte seçilen uygulamanın yine de bir bootstrap, betik veya tam sürüm referansı bildirmesi gerekir. Derleme girdileri ve içe aktarılan kayıtlar [kaynak kabulü](./releases.md) sürecine katılır.

Her okuma işlemi, asıl dosyayı ve onun tüm yerel içe aktarma grafiğini yeni, kısa ömürlü bir süreçte değerlendirir. Geçişli (transitive) bir içe aktarmada yapılan değişiklik bir sonraki yeniden yüklemede geçerli olur; önceki bir seçimden kalan ESM veya CommonJS önbelleği tutulmaz. TypeScript, `import.meta.url`, `createRequire`, çağıran çalışma dizini ve geçerli ortam değişkenleri normal anlamlarını korur. Göreli uygulama yolları daha sonra yapılandırma dizinine sabitlenir; açıkça belirtilen mutlak bir `cwd` ise korunur.

Fabrika fonksiyonu düz bildirimsel nesneler, diziler ve sonlu ilkel (primitive) değerler döndürür. İsteğe bağlı `undefined` değerleri korunur. Sonuç içindeki fonksiyonlar, erişimciler (accessor), sınıf örnekleri, döngüsel referanslar, semboller ve `bigint` değerleri sessizce kaldırılmak veya dönüştürülmek yerine reddedilir. Çalıştırılabilir yaşam döngüsü kancalarını (hook) ekosistem sonucuna değil, `defineSystem` içine koyun. Bir fabrika fonksiyonu servis başlatmamalı veya denetleyicinin `process.env` nesnesini değiştirmeye dayanmamalıdır: okuma işleminden sonra süreci sonlanır. Yapılandırma, dosya sistemi ve ağ erişimine sahip güvenilir çalıştırılabilir kod olmaya devam eder; bu izolasyon izinleri değil, tazeliği ve yaşam süresini kontrol eder.

```typescript
import { loadEcosystemConfig, loadEcosystemConfigFile } from '@omnitron-dev/omnitron/config';

const config = await loadEcosystemConfig(projectDirectory, 'runtime', { timeoutMs: 30_000 });
const build = await loadEcosystemConfigFile(configFile, 'release', { timeoutMs: 30_000 });
```

`EcosystemLoadOptions.timeoutMs` varsayılan olarak 60 saniyedir ve on dakikaya kadar pozitif bir değeri kabul eder. Tanım ve ekosistem okumaları aynı alt süreç yaşam döngüsünü kullanır: çağıran taraf sonucu ve sürecin çıkışını bekler, zaman aşımı okuyucuyu sonlandırır ve üst sürecin bağlantısının kesilmesi bekleyen asenkron bir okumayı bitirir. Çıktı özeldir ve 1 MiB ile sınırlıdır; döndürülen veri ise 16 MiB ile sınırlıdır. Hatalar, kimlik bilgileri maskelenmiş ve boyutu sınırlandırılmış bir neden ve sebep bilgisi tutar. İçe aktarma çıktısı CLI JSON çıktısını kirletmez.

### Üst düzey alanlar — `IEcosystemConfig` {#top-level-fields--iecosystemconfig}

| Alan           | Tür                                                        | Zorunlu  | Varsayılan                           |
| -------------- | ---------------------------------------------------------- | :------: | ------------------------------------ |
| `project`      | `string`                                                   |          | —                                    |
| `apps`         | `IEcosystemAppEntry[]`                                     |    ✓     | —                                    |
| `stacks`       | `Record<StackName, IStackConfig>`                          |          | —                                    |
| `infrastructure` | `InfrastructureConfig`                                   |          | —                                    |
| `gateway`      | `{ port?, configDir?, image? }`                            |          | port `8080`, imaj `openresty/openresty:alpine` |
| `supervision`  | `{ strategy, maxRestarts, window, backoff }`               |    ✓     | one_for_one / 5 / 60 000 ms / expo   |
| `monitoring`   | `{ healthCheck, metrics }`                                 |    ✓     | 15 sn / 5 sn                         |
| `logging`      | `{ level, maxSize, maxFiles, compress, databaseRetentionDays }` |    ✓     | info / 50 MB / 10 / true / 14 gün    |

`StackName`, `'dev' | 'test' | 'staging' | 'prod' | string` türündedir.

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
| `name`          | Benzersiz uygulama kimliği — her CLI komutu tarafından kullanılır         |
| `bootstrap`     | `cwd`'ye göreli veya mutlak kaynak ya da derlenmiş bootstrap yolu         |
| `script`        | Klasik bir `main.ts` dosyasının yolu (eski tek süreçli uygulamalar)       |
| `enabled`       | `false` değeri `startAll` sırasında uygulamayı atlar                      |
| `critical`      | `maxRestarts` sınırını aşan çökmeler **arka plan servisini (daemon)** durdurur |
| `dependsOn`     | Bu uygulamayı başlatmadan önce belirtilen uygulamaların sağlıklı duruma geçmesini bekler |
| `env`           | Süreç ortam değişkenlerinin üzerine birleştirilen uygulama düzeyindeki ortam değişkenleri |
| `cwd`           | Göreli yollar için temel dizin; otomatik olarak yapılandırmanın dizinine sabitlenir |
| `restartPolicy` | Ekosistem `supervision` ayarının uygulama bazlı geçersiz kılınması (`afterExhaustion: 'manual' \| 'retry'` dahil) |
| `releaseFrom`   | Doğrulanmış bir üretici sürüm yapıtını içe aktaran `ReleaseArtifactReference` (`{ release, manifestSha256, app }`) |
| `releaseEntry` / `requestOnlyEntry` / `releaseRoot` | Sürüm destekli uygulamalar için derlenmiş giriş noktası, yalnızca istek doğrulama girişi ve kurulu sınır kökü |
| `startupTimeout`| Başarısız sayılmadan önce hazır olma el sıkışması için maksimum ms (varsayılanlar: bootstrap alt süreçleri için `60_000` ms, klasik `script` uygulamaları için `30_000` ms) |
| `watch`         | Geliştirme modu dosya izleme: string=dizin; tam yapılandırma; veya `false` |
| `staticCheckoutFiles` | Checkout-only `omnitron sdk reattest` için uygun olan klasik `watch: false` uygulamalarındaki tam `cwd` göreli izlenen statik tarayıcı varlıkları (`.css`, `.png`, `.jpg`/`.jpeg`, `.webp`, `.gif`, `.ico`, `.woff`, `.woff2`) |

Bir ekosistem girdisi tek bir uygulamayı tanımlar. Kopya (replica) sayılarını `processes[].instances` kullanarak ayrı ayrı `defineSystem` süreç girdileri üzerinde tanımlayın; klasik bir `script` girdisi tek bir süreç başlatır. Uygulama genelinde geçerli bir `instances` geçersiz kılması yoktur. Mevcut bir yapılandırmadaki birden farklı bir çarpan, istenenden daha az süreci sessizce başlatmak yerine yaşam döngüsü değişikliklerinden önce reddedilir. Çalışma zamanı havuzu yeniden boyutlandırması `omnitron scale <app> <count> --process <pool>` komutunu kullanır ve bildirilen topolojiyi yeniden yazmaz.

### `AppReadinessConfig` {#appreadinessconfig}

`probes`, benzersiz şekilde adlandırılmış 1–16 adet kontrol içerir. `intervalMs` (1–300 saniye, varsayılan 5 saniye) sonuçların yeniden kullanım süresini sınırlar; `timeoutMs` (100 ms–10 saniye, varsayılan 3 saniye) her HTTP kontrolünü sınırlar. HTTP yoklamaları (probe) `url`, isteğe bağlı başarılı `expectedStatus` ve 1–16 adet tam JSON skaler alanı içeren isteğe bağlı `expect` bildirir. Klasik uygulama başına bir nabız (heartbeat) yoklaması `cwd`'ye göreli `file` ve `maxAgeMs` (1 saniye–24 saat) bildirir. Birden fazla alan (domain) kontrolünü bu raporda birleştirin. Bootstrap uygulamaları tamamlanan işi `hooks.onHealthCheck` üzerinden bildirir. Bkz. [hazır olma ve nabız (heartbeat) örnekleri](./diagnostics.md#classic-services-and-completed-work).

### `IWatchConfig` {#iwatchconfig}

```typescript
interface IWatchConfig {
  directory: string;        // relative to cwd or absolute
  include?:  string[];      // additional directories
  ignore?:   string[];      // whole path segments; merged with defaults
  debounce?: number;        // default 300 ms
}
```

Dosya sistemi izleyicisi tam yol segmentlerini karşılaştırır: `['test']` bir test
dizinini hariç tutar; `['test/**']` bir glob değildir ve hiçbir segmentle
eşleşmez. Varsayılanlar `node_modules`, `dist`, `.git` ve test dizinlerini
içerir. Önyükleme (bootstrap) kaynak değişiklikleri, çalışma alanı kütüphaneleri
dahil olmak üzere derleyicinin içe aktarma grafiğini (import graph) kullanır. Her
iki izleyici modu için [geliştirme tarifine](./recipes.md) bakın.

İzleme (watch), paylaşılan bir yürütme sahibi (owner) içindeki bir uygulama
politikasıdır. Kurulu sürümler, diğer uygulamalar geliştirme modunu kullanıyor
olsa bile hem izleyicilerden hem de kaynak derlemesinden hariç tutulur. Bu
sürümlerin `releaseRoot` alanı kurulu yürütme sınırını işaretler; başlatma
makbuzları (launch receipts) ve bütünlük denetimleri dosyalarını doğrulamaya
devam eder. Sürüm kabulünü (release admission) atlamak için bir kaynak
girdisine `releaseRoot` eklemeyin.

`watch: false`, bir kaynak girdisi için otomatik yeniden derleme ve yeniden
başlatmayı bastırır; açık bir yeniden başlatma işlemi yine de mevcut TypeScript
kaynaklarını derler. İzlemeyi devre dışı bırakmak, izleyicinin
sonlandırılmasını bekler ve kuyruğa alınmış otomatik yeniden başlatmaları iptal
eder. Etkinleştirmek ise başka bir düzenleme gerektirmeden, devre dışı
bırakıldığı süre boyunca yapılan değişiklikleri uzlaştırır.

Bir yeniden başlatma işlemi uygulamayı zaten durduruyorken uygulama açıkça
yeniden tanımlanırsa, birebir aynı tanım dahil olmak üzere önceki yeniden
başlatma isteği iptal edilir. Uygulama mevcut tanımıyla durdurulmuş olarak
kalır; uygulamayı inceleyin ve açıkça başlatın. Uygulamanın tanımı
değişmediğinde, yalnızca genel izlemeyi (global watch) devre dışı bırakmak
zaten kabul edilmiş bir yeniden başlatmanın tamamlanmasına izin verir.

Kurulu bir yığını (stack) durdurmak ve sürdürmek, doğrulanan sürümünü bu izleme
politikasından bağımsız olarak korur. Bu garantiler güncel bir yürütme sahibi
(execution owner) gerektirir; yalnızca denetleyiciyi (controller) güncellemek,
daha eski bir yürütme sahibinde halihazırda yüklü olan izleyiciyi değiştiremez.

### `IStackConfig` {#istackconfig}

Bir yığın (stack), proje içinde bir ortamın kapsamını belirler. Açılış (boot)
ve otomatik kurtarma, etkinleştirilmiş yığınları birbirinden bağımsız olarak
kabul eder: yerel Docker kullanılabilirliği, uzak bağlantıyı veya harici
altyapı kullanan yığınları engellemez. Sağlama (provisioning) hataları yalnızca
etkilenen yığına bağlı kalır ve bu yığın bir ila on beş dakika arasında kendi
üstel geri çekilme (exponential backoff) süresiyle yeniden dener. Çalışan ve
performansı düşmüş (degraded) yığınlar uygulama gözetimi (supervision) altında
kalır; kurtarma işlemi bunları toptan yeniden başlatmaz.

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

| Alan              | Etki                                                                                |
| ----------------- | ----------------------------------------------------------------------------------- |
| `type`            | `local` — tek ana bilgisayar; `remote` — tek uzak ana bilgisayar; `cluster` — çoklu düğüm |
| `infrastructureOwnership` | `stack` (varsayılan) sağlama/göç (provisioning/migrations) işlemlerinin sahibidir; `controller` üretilmiş, sahip olmayan (non-owning) bir düğüm tahsisidir; `external` açıkça yapılandırılmış mevcut servisleri kullanır |
| `managedOrigin`   | `controller` tahsisleri için gerekli kaynak proje/yığın bağlaması; hiçbir zaman bir proje temel adından (basename) çıkarılmaz |
| `watch`           | Yönetilen kaynak uygulamalar için varsayılan `true`; gerektiğinde açıkça devre dışı bırakın |
| `nodes`           | `remote`/`cluster` için: `IStackNode` katılımcılarının listesi                      |
| `infrastructure`  | Ekosistem `infrastructure` ayarının yığın bazında geçersiz kılınması               |
| `settings`        | Konteyner öneki, port ofsetleri, env, günlük (log) düzeyi                          |
| `apps`            | `'all'` veya açık liste — bu yığında hangi ekosistem uygulamalarının çalışacağı    |
| `portRange`       | Bu aralık içinde yığın servisleri için portları otomatik tahsis et                 |
| `serviceOverrides`| Bildirilen altyapının servis bazında geçersiz kılınması (harici ana bilgisayara yönlendirme vb.) |
| `capacity`        | `omnitron topology capacity` ve aşamalı dağıtım (rolling-deployment) duraklatma kabulü tarafından kullanılan isteğe bağlı `StackCapacity` (`apps`, `peakConnections`, `peakRequestsPerSecond`, `connectionsPerNode`, `requestsPerSecondPerNode`, `headroomPercent`, `reserveNodes`, isteğe bağlı `monthlyCostPerHost`) |
| `release`         | `StackReleaseRequirements`: `mode`, `requiredGates`, `requiredProducerGates`, `requireOnRemote`, `verifiedOn`, `attest?: { provision?: boolean }` |
| `installedHandoff`| Alıcıya özgü yerel doğrulanmış sürüm kurulum işaretçileri (hiçbir zaman devir RPC'si üzerinden sağlanmaz) |

Sahip olmayan (non-owning) modlar yalnızca yerel uygulama tahsisleri için
geçerlidir. Açık uygulama bağlantı ayarlarını korurlar, yığın düzeyindeki
altyapı bildirimlerini ve `serviceOverrides` ayarlarını reddederler ve diğer
yığınlara ait olabilecek ekosistem altyapı varsayılanlarını yok sayarlar.
Gereksinim keşfi, bir düğüme yedek servisler oluşturma veya bunların göçlerini
(migrations) çalıştırma yetkisi vermez. Bkz.
[altyapı sahipliği](./infrastructure.md#infrastructure-ownership).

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

Her uzak düğüm kendi omnitron arka plan servisini (daemon) çalıştırır
(genellikle **slave** olarak). Ana (master) arka plan servisi, `OmnitronSync`
servisi aracılığıyla durum çoğaltmasını koordine eder.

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

Port ofsetleri, `dev` ve `staging` yığınlarını aynı ana bilgisayar üzerinde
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

| Strateji        | Davranış                                                           |
| --------------- | ------------------------------------------------------------------ |
| `one_for_one`   | Yalnızca çöken uygulamayı yeniden başlat; diğerleri çalışmaya devam eder |
| `one_for_all`   | Biri çöktüğünde tüm uygulamaları yeniden başlat (atomik yığın yeniden başlatması) |
| `rest_for_one`  | Çöken uygulamayı + ondan sonra başlatılan her uygulamayı yeniden başlat (basamaklı düzeltme) |

Varsayılanlar: `one_for_one` / `5` yeniden başlatma / `60 000` ms penceresi /
üstel geri çekilme (exponential backoff) `{ initial: 1 000, max: 30 000, factor: 2 }`.

### `monitoring` {#monitoring}

```typescript
monitoring: {
  healthCheck: { interval: 15_000, timeout: 5_000 },
  metrics:     { interval: 5_000, historyMaxAge: '7d' },
  // alertSink?: { app: string; service: string; method: string; host?: string }
}
```

| Alan                      | Etki                                            |
| ------------------------- | ----------------------------------------------- |
| `healthCheck.interval`    | Yoklamaların (probes) ne sıklıkla çalışacağı (varsayılan 15 sn) |
| `healthCheck.timeout`     | Yoklama başına zaman aşımı sınırı (varsayılan 5 sn) |
| `metrics.interval`        | Örnekleme sıklığı (varsayılan 5 sn)             |
| `metrics.historyMaxAge`   | Kalıcı geçmiş saklama süresi (varsayılan olarak `7d`); süreyi Titan doğrular |
| `metrics.retention`       | Eski (legacy) sayısal ayar; kalıcı depoyu kontrol etmez |
| `alertSink`               | Arka plan servisi uyarıları için isteğe bağlı Netron teslim hedefi `{ app, service, method, host? }` |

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

`maxSize` ve `maxFiles` disk üzerinde döndürülen (rotated) **dosyaları**
sınırlar. `databaseRetentionDays` ise **tabloyu** sınırlar — farklı bir hata
moduna sahip farklı bir depolama alanıdır ve bu ayar var olana kadar tablonun
hiçbir sınırı yoktu: geliştirme ana bilgisayarı 13 GB `logs` boyutuna ulaştı. İki
hafta, hafta sonundan kalan bir olayı incelemek için yeterince uzun ve tablonun
diskteki en büyük şey olmaktan çıkması için yeterince kısadır.

Saklama süresi (retention) satırları siler; dosyayı küçültmez. Postgres serbest
bırakılan sayfaları tablo içinde tutar ve yeniden kullanır, dolayısıyla bir kez
büyümüş olan tablo diskte büyük kalmaya devam eder — `doctor` bunu ayrı olarak
`db.bloated` şeklinde raporlar ve alanı `VACUUM FULL` veya `pg_repack` ile geri
kazanmanızı söyler. Canlı satır sayısından çok daha büyük bir `logs` tablosu,
saklama politikasının çalıştığı ancak alanın basitçe işletim sistemine geri
verilmediği anlamına gelir.

Aldığı yapılandırmada bu anahtar bulunmadığında arka plan servisi saklamayı
**kapalı** konuma getirir — toplayıcı (collector) içinde seçilecek yanlış bir
varsayılan, kimsenin silinmesini istemediği geçmişi silebilir. Normal yoldan
yüklenen yapılandırmalar yukarıdaki varsayılanı taşır; elle oluşturulan bir
yapılandırma taşımaz.

Uygulama bazında geçersiz kılmalar `IAppDefinition.observability.logging`
içinde yer alır (aşağıdaki `defineSystem` bölümüne bakın).

### `gateway` {#gateway}

```typescript
gateway: {
  port:      8080,
  configDir: 'infra/nginx',
  image:     'openresty/openresty:alpine',
}
```

Yapılandırıldığında Omnitron, yığın başına bir OpenResty/Lua ağ geçidi
(gateway) konteyneri sağlar — ters vekil (reverse proxy), bakım modu (Redis
üzerinden yönetilen), hız sınırlama (rate limiting), gelecekteki PoW captcha
desteği.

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

Her girdi tam olarak bir fork (veya `instances > 1` olduğunda N fork'luk bir havuz) hâline gelir.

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

- `expose: true` — Omnitron, bu süreçteki `@Service` meta verilerini otomatik olarak keşfeder ve uygulamanın özel Netron bağlamına bir proxy kaydeder. Havuzlar yük dengelemeli dağıtım kullanır; singleton'lar ise mevcut alt süreçlerini takip eder.
- `access: [...]` — bu sürecin ihtiyaç duyduğu Netron servis adlarının listesi. Bootstrap, proxy'leri `createToken('topology:{ServiceName}')` altında DI'a enjekte eder.

Servis adları tek bir uygulama başlatması içinde çözümlenir. Başka bir projedeki veya yığındaki özdeş adlar bağımsızdır; tek bir uygulama içinde yinelenen sağlayıcılar başlatmayı başarısız kılar. Bkz. [uygulama servis izolasyonu](./topology.md#application-service-isolation).

`access`, enjekte edilen kardeş proxy'leri bildirir. Bir uygulamadaki süreçler, uygulamanın özel servis ad alanını paylaşır. Bu kardeşler arasında işletim sistemi izolasyonu veya metot bazında yetkilendirme oluşturmaz.

#### Taşıma katmanları {#transports}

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

Netron'ı bu belirli süreçten söz konusu protokoller üzerinden dışa açmak için `transports.http.port` veya `.websocket.port` değerini ayarlayın.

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

`auto` stratejisi `titan-pm` otomatik ölçekleyicisini kullanır — orkestratör, hedeflere göre worker ekler veya çıkarır. `fixed` ise yükten bağımsız olarak bildirilen `instances` sayısını korur.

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

`auth: false` bunu açıkça devre dışı bırakır; belirtilmezse uygulamanın kimlik doğrulama ayarını devralır.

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

| Alan              | Tür                                                                                                                                                     |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `database`        | `boolean \| { dialect?, pool?, extensions?, dedicated? }` (`dedicated` okunmaz; her uygulama yığının paylaşılan PostgreSQL konteynerinde kendi veritabanını alır) |
| `redis`           | `boolean \| { prefix?, dedicated? }` (`dedicated` okunmaz; her uygulama, atanan bir DB indeksi ile yığının Redis konteynerini paylaşır)                 |
| `s3`              | `boolean \| { bucket?, quota? }`                                                                                                                        |
| `services`        | `{ discovery?, notifications?, pricing? }`                                                                                                              |
| `infrastructure`  | `Record<string, IServiceRequirement>` — özel konteynerler                                                                                               |

`services`, daemon'ın sizin için tedarik ettiği altyapı yerine sizin adınıza bağladığı paylaşılan yetenekleri etkinleştirir:

| Bayrak | Neyi bağlar |
| ------ | ----------- |
| `discovery` | Uygulamayı servis keşfine kaydeder |
| `notifications` | Uygulamayı bildirimler Redis veritabanına bağlar |
| `pricing` | Uygulamanın fiyat verilerini RPC üzerinden istemek yerine doğrudan kaynaktan okuyabilmesi için `pricingRedis`'i — ana bilgisayar (host), port, parola ve **fiyatlandırma uygulamasının kendi Redis veritabanı indeksini** — enjekte eder |

Varlığını bilmeye değer olan seçenek `pricing`'dir: tasarımı gereği uygulamalar arasıdır, veritabanı indeksi sizin tarafınızdan yazılmak yerine daemon tarafından tahsis edilir ve başka hiçbir şey bir uygulamaya diğer bir uygulamanın Redis'ine bağlantı sağlamaz.

Omnitron bunları okur, eksik altyapıyı tedarik eder ve çözümlenmiş ortam değişkenlerini (`DATABASE_URL`, `REDIS_URL`, `SEARCH_URL`) başlangıçta uygulamaya enjekte eder. Uygulama hiçbir zaman altyapı adreslerini koda gömmez.

→ Tam başvuru: [Altyapı](./infrastructure.md).

### Yaşam döngüsü kancaları {#lifecycle-hooks}

Uygulama ve süreç düzeyindeki `hooks` alanları aynı yapıya sahiptir:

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

Süreç düzeyindeki kancalar uygulama düzeyindekileri geçersiz kılar. Şema tutarlılık kontrolleri için `beforeStart`, etkinleştirmeyi doğrulanmış worker ve probe hazırlığına bağlamak için `prepare` (tek örneğe sahip süreçlerde `afterStart` yerine `activation: 'after-ready'` ile birlikte; herhangi bir süreç `activation` bildirdiğinde varsayılan `shutdown.timeout` değeri `15_000` ms / `PREPARED_SHUTDOWN_MS` olur), önbellek ön yüklemesi için `afterStart`, özel kontrolleri sağlık yoklamasına sunmak için `onHealthCheck` kullanın. Eyleme geçirilebilir `message` değerlerine sahip adlandırılmış `checks` döndürün: `details` gibi rastgele alanlar süreç sağlığı sözleşmesinin bir parçası değildir. Daemon, kontrol adlarını ve mesajlarını hem CLI hem de Console için korur. Bkz. [alan hazırlığı](./diagnostics.md#domain-readiness).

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

Özel rotalar, aynı HTTP taşıma katmanı üzerinde Netron ile dışa açılan servislerin yanında yer alır.

## Daemon yapılandırması — `IDaemonConfig` (proje yapılandırması değil) {#daemon-config--idaemonconfig-not-project-config}

Daemon'ın kendi yapılandırması — yollar, portlar, rol, küme, gizli bilgiler, sağlık izleyicisi — `omnitron.config.ts` içinde **değildir**. Varsayılanlar kod içine yerleştirilmiştir (bkz. [Daemon / yapılandırma varsayılanları](./daemon.md#daemon-configuration)). Desteklenen örnek politikasını `~/.omnitron/config.json` (veya seçilen `OMNITRON_HOME`) içinde kalıcı olarak saklayın. CLI bayrakları ve ortam değişkenleri yalnızca açıkça dışa vurdukları ayarları geçersiz kılar. Bunlar canlı değişiklikler değil, başlangıç ayarlarıdır.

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
  cluster?:    { enabled, discovery?: 'postgres', clusterId?, recipientId?, leaseTtlMs?, heartbeatInterval? };
  secrets?:    { provider: 'file'|'env'; path?; passphrase? };
  auth?:       { jwtSecret? };
  wsMaxPayload?: number;   // max inbound WebSocket frame size in bytes (default 8 MiB)
  ownerRecovery?: { authorityFile: string }; // path to mode-0600 commissioned owner-recovery authority JSON (master only)
  requestRateLimit?: { windowMs?, maxRequests?, globalMaxRequests?, trustProxy?, enabled? };
  httpRateLimit?:    { windowMs?, maxRequests?, globalMaxRequests?, trustProxy?, enabled? }; // legacy alias
  releaseBuildConcurrency?: number;
  executionHost?:    { enabled: boolean; directory?: string }; // resident execution owner toggle and state dir
  files?:            { enabled?: boolean; roots?: Array<{ id: string; label: string; path: string; readOnly?: boolean }> };
  healthMonitor?: { intervalMs?, concurrency?, offlineTimeoutMs?, startupTimeoutMs?, ...retentionDays? };
  applicationReadiness?: Record<string, AppReadinessConfig>; // qualified app names, HTTP fallback
  backups?: { databaseTimeoutMs?: number; scheduledDatabaseExclusions?: string[] };
  terminal?: Partial<TerminalPolicy>; // programmatic IDaemonConfig startup policy
}
```

Üç ek örnek düzeyinde ayar, `IDaemonConfig` üzerinde değil `SavedDaemonConfig` (`~/.omnitron/config.json`) içinde saklanır: `webapp?: boolean` (Console sunucusunun otomatik olarak başlatılıp başlatılmayacağı), `releaseStore?: ReleaseStoreConfig` (S3 uyumlu artifact deposu `{ endpoint, bucket, region?, forcePathStyle?, prefix?, ssh?, accessKey: SecretRef, secretKey: SecretRef }`) ve `storageRoots?: StorageRootPolicy` (`omnitron storage roots` tarafından kaydedilen, başlangıçta `OMNITRON_STORAGE_VM_ROOT`, `OMNITRON_STORAGE_BACKING_ROOT` ve `OMNITRON_STORAGE_SCRATCH_ROOT` üzerinden beslenebilen ve RPC ile görünür daemon ayarlarıyla hiçbir zaman birleştirilmeyen örnek yerel dosya sistemi kimlikleri).

### Veritabanı yedekleme politikası {#database-backup-policy}

Bu alanı, diğer ayarları ve özel dosya izinlerini koruyarak daemon'ın mevcut `config.json` dosyasına birleştirin:

```json
{
  "backups": {
    "databaseTimeoutMs": 1800000
  }
}
```

Değer milisaniye cinsinden pozitif bir tam sayıdır ve en fazla `86400000` (24 saat) olabilir. Belirtilmezse 30 dakika seçilir. Aynı süre bütçesi; akışlar, sıkıştırma ve dayanıklı dosya yayımlama dahil olmak üzere her yerel veya Docker PostgreSQL dökümü ve geri yüklemesini kapsar. Geçersiz değerler, yedekleme RPC'si ve zamanlamalar kullanılabilir hâle gelmeden önce başlatmayı reddeder. S3 nesne aktarımları ve Tor arşivleri bu ayarı kullanmaz.

Değiştirilmiş bir politikayı planlı bir yeniden başlatma veya gözden geçirilmiş bir [arka uç değişimi](./backend-handoff.md) yoluyla yükleyin. Geçerli `databaseTimeoutMs` değerini ve son zamanlanmış geçişi `omnitron backup schedules --json` ile okuyun. Süre sınırı, büyüyen bir arşivi yazmak için harcanan zamanı da içerir. Süre dolduğunda tanılama çıktısı aşamayı ve işlenen arşiv baytlarını raporlar. Gzip dökümü için bu sayı sıkıştırılmış bayt cinsindendir. PostgreSQL sıkıştırılmamış aktarım ilerlemesini ayrı olarak raporlar. Süre bütçesini artırırken depolama alanında arşivin tamamı için yer bulunduğunu doğrulayın. Geri yükleme süresi dolmadan önce uygulanan SQL komutları veritabanında kalabilir. Bkz. [yedekleme ve geri yükleme](./cli.md#backups).

#### Yerel veritabanlarını zamanlanmış dökümlerden hariç tutma {#scheduled-database-exclusions}

0.4.13 sürümü, daemon'ın `config.json` dosyasına `backups.scheduledDatabaseExclusions` alanını ekler. Bunu tam `project/stack/database` hedeflerinin bir listesi olarak ayarlayın. `project/stack` adını veren bir girdi, bu ana bilgisayardaki söz konusu yığında bulunan tüm PostgreSQL veritabanlarını kapsar. Örneğin bir geliştirici, mevcut saatlik zamanlama diğer veritabanlarını korumaya devam ederken yeniden üretilebilir bir önbelleği ve bir deneme ortamını hariç tutabilir.

```json
{
  "backups": {
    "scheduledDatabaseExclusions": ["catalog/dev/cache", "catalog/scratch"]
  }
}
```

Belirtilmemiş veya boş bir liste tüm uygun veritabanlarını dahil eder. Daemon, politikayı başlangıçta zamanlanmış `all`, `full` ve tek veritabanı geçişlerine uygular. Kontrol düzlemi, daemon durumu ve diğer kaynak yedeklemeleri normal kapsamlarını korur. Gözden geçirilmiş bir yeniden başlatma veya arka uç değişiminin ardından `omnitron backup schedules --json`, yüklenen hariç tutmaları, bunların kapsadığı erişilebilir veritabanlarını ve her geçiş tarafından kaydedilen hariç tutmaları gösterir. Manuel yedekleme ve geri yükleme hâlâ kayıtlı veritabanı kaynağını kullanır. Zamanlanmış rotasyon, hariç tutulan bir veritabanına ait arşivleri saklar. Ayrıca kayıtlı kaynakları bir hariç tutma kuralıyla eşleşebilecek eski arşivleri de korur. Diğer veritabanları normal rotasyonlarını sürdürür.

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
  workspace?: string;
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

`src/config/types.ts` içinde tanımlanmıştır — tam alan yapıları için oraya bakın (`AggregatedHealthDto.apps[name]` isteğe bağlı `observedAt` alanını da içerir). CLI ve web uygulaması bunları doğrudan tipli `DaemonClient` üzerinden tüketir.

## Doğrulama {#validation}

`defineSystem()`, modül yüklemesi sırasında `validateProcessTopology` kullanarak senkron olarak doğrulama yapar
(bu fonksiyon `@omnitron-dev/omnitron` ve `@omnitron-dev/omnitron/config` paketlerinden de dışa aktarılır):

| Kontrol                                       | Fırlatılan hata                                 |
| --------------------------------------------- | ----------------------------------------------- |
| `name` eksik veya metin (string) değil        | `DefineSystemError`                             |
| `processes` boş                               | `DefineSystemError('At least one process must be defined')` |
| Düz nesne olmayan veya numaralandırılamayan süreç tanımlayıcıları | `DefineSystemError` (`validateProcessTopology`) |
| `name` alanı olmayan süreç                    | `DefineSystemError('Every process must have a name')` |
| `module` alanı olmayan süreç                  | `DefineSystemError('Process X must have a module path')` |
| Yinelenen süreç adı                           | `DefineSystemError('Duplicate process name X')` |
| HTTP portu 1–65535 aralığında bir tam sayı değil | `DefineSystemError('Process X has invalid HTTP port N')` |
| WebSocket portu 1–65535 aralığında bir tam sayı değil | `DefineSystemError('Process X has invalid WebSocket port N')` |
| `instances > 1` ile sabit HTTP/WS portu veya çakışan bağlama adresleri (`0.0.0.0`, `[::]`, kanonikleştirilmiş IPv6) | `DefineSystemError` (`validateProcessTopology`) |
| Geçersiz otomatik ölçeklendirme sınırları (`2 <= instances <= maxInstances` koşulunu sağlamalıdır) | `DefineSystemError` (`validateProcessTopology`) |
| `instances > 1` ile `activation: 'after-ready'`, eksik `hooks.prepare` veya `afterStart` ile birlikte kullanım | `DefineSystemError` (`validateProcessTopology`) |
| HTTP/WS portu olmayan bir süreçte `rateLimit` veya serileştirilemeyen ilke | `DefineSystemError` (`validateRateLimits`) |

Geçersiz yapılandırmalar `import('bootstrap.js')` aşamasında başarısız olur — daemon
hatayı yüzeye çıkarır ve uygulamayı `errored` olarak işaretler.

## Yükleyici davranışı {#loader-behaviour}

`loader.ts` içindeki `loadEcosystemConfig(cwd)`, **doğrudan `cwd` içinde** `omnitron.config.ts`,
`omnitron.config.js` ve `omnitron.config.mjs` dosyalarını kontrol eder — üst dizinlere
doğru tarama yapmaz. `omnitron up` çalıştırıldığında çözümleme sırası şu şekildedir:

1. Açıkça belirtilen `--config <path>`.
2. Proje kayıt defterinde açıkça belirtilen `--project <name>`.
3. `cwd` ile eşleşen kayıtlı proje (doğrudan `cwd` içinde `omnitron.config.ts`).
4. İlk kayıtlı proje, ardından `loadEcosystemConfig(cwd)`.

Proje dizinindeki `omnitron.stacks.json` dosyasına kaydedilen kullanıcı tanımlı stack'ler,
`omnitron.config.ts` bildirimlerinin altına birleştirilir (ad çakışmalarında `config.stacks`
önceliklidir). `@omnitron-dev/omnitron/config` ayrıca `createOmnitronConfigSchema(z)`
(`config/default.json` içindeki `omnitron` bloğu için Zod doğrulayıcı), `loadEcosystemConfigSafe`,
`ECOSYSTEM_CONFIG_NOT_FOUND`, `DEFAULT_ECOSYSTEM`, `DEFAULT_PORTS`, `CLI_VERSION` ve
`DAEMON_SERVICE_ID` öğelerini dışa aktarır.

`IEcosystemAppEntry` üzerindeki `cwd`, uygulamayı bildiren yapılandırmanın dizinine
otomatik olarak sabitlenir — uygulama girdisi içindeki göreceli yollar daemon'un çalışma
dizinine değil, proje köküne göre çözümlenir. Elle geçersiz kılmaya nadiren ihtiyaç duyulur.

## Önerilen dizin düzeni {#recommended-layout}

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

## Kaçınılması gereken yaklaşımlar {#anti-patterns}

- **Gizli bilgileri `omnitron.config.ts` içine koymak.** Bu dosya
  sürüm kontrolüne eklenir. `omnitron secret set` kullanın ve uygulama
  içinde `process.env` üzerinden okuyun.
- **Aynı uygulamada `bootstrap` ve `script` alanlarını birlikte kullanmak.** Birini seçin:
  yeni kodlar için `bootstrap`, yalnızca eski klasik uygulamalar için `script`.
- **Stack'ler arasında port numaralarını sabit kodlamak.** Geliştirme ve hazırlık (staging)
  ortamlarının aynı sunucuda birlikte çalışabilmesi için `portOffsets` kullanın.
- **`topology.expose` olmadan `instances > 1` kullanmak.** Havuz worker'ları
  `expose` olmadan kardeş süreçlere görünmez olur. Ya bunu ekleyin ya da
  havuzu kaldırın.
- **Her yere `critical: true` koymak.** Bu durumda herhangi bir çökme daemon'u
  durdurur. `critical` seçeneğini, yokluğu dağıtımı gerçekten geçersiz kılan tek
  uygulama için ayırın.
- **`OmnitronAppConfig` kullanmak yerine altyapı eklemek için `config/default.json` dosyasını elle düzenlemek.**
  Şema doğrulanır — bildirimsel yaklaşım doğru yoldur.

## Etkileşimli SSH politikası {#interactive-ssh-policy}

`IDaemonConfig.terminal`, bir daemon programatik olarak oluşturulurken veya başlatılırken (`DaemonStartOptions`) `enabled`, `maxSessions`, `maxSessionsPerOwner`, `idleTimeoutMs`, `absoluteTimeoutMs` ve `disconnectTimeoutMs` alanlarını kabul eder. Bu ayarlar `omnitron.config.ts` dosyasından okunmaz. Bkz. [SSH politikası tablosu ve varsayılanlar](./terminal.md#session-lifetime-and-limits).


## Dosya çalışma alanı dışa aktarımları {#file-workspace-exports}

`~/.omnitron/config.json` içindeki `files`, düğüm başına yönetici dosya erişimini yapılandırır; proje ekosistemi ayarı değildir. Belirtilmemesi, daemon işletim sistemi izinleri dahilinde `/` dosya sistemini erişime açar. Dışa aktarımları devre dışı bırakmak için `enabled: false` veya `roots: []` ayarlayın. Açık bir `roots` dizisi, varsayılanı `{ id, label, path, readOnly? }` girdileriyle değiştirir. Yapılandırma örnekleri ve sınırlar için [Dosya çalışma alanı](./files.md#configure-access-per-node) belgesine bakın.

## Ayrıca bakınız {#see-also}

- [Mimari](./architecture.md) — bu yapılandırmaların neyi yönettiği
- [Daemon](./daemon.md) — kendi yapılandırması ve yaşam döngüsü
- [Orkestratör](./orchestrator.md) — başlatma sırasında `defineSystem` tanımının neye dönüştüğü
- [Altyapı](./infrastructure.md) — `OmnitronAppConfig` derinlemesine incelemesi
- [CLI](./cli.md) — bu yapılandırmayı okuyan komutlar
