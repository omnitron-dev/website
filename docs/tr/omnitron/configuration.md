---
sidebar_position: 7
id: "tr/omnitron/configuration"
slug: "/tr/docs/omnitron/configuration"
title: "Yapılandırma"
description: "omnitron.config.ts, defineEcosystem() ve defineSystem() için her bir alanın açıklaması."
locale: "tr"
canonicalId: "omnitron/configuration"
canonicalSha256: "cb817ef99f9a8814"
---

# Yapılandırma {#configuration}

Bir depo, [birden fazla yığına sahip tek bir projedir](./projects.md). Paylaşılan
uygulama tanımları için kök yapılandırmayı kullanın; ek yapılandırmalar, yeni
projeler oluşturmadan adlandırılmış yığınlar ekleyebilir.

Omnitron iki dosya tarafından yönlendirilir:

| Dosya | Amaç | İçe Aktarılanlar |
| ----- | ---- | ---------------- |
| `omnitron.config.ts` (depo kökü) | **Ecosystem** — hangi uygulamaların var olduğu, yığınlar, altyapı | `defineEcosystem({ ... })` |
| `apps/<name>/src/bootstrap.ts` (uygulama başına) | **System** — uygulamanın hangi süreçleri çalıştırdığı | `defineSystem({ ... })` |

Ekosistem yapılandırması `default` olarak veri veya bir fabrika fonksiyonu dışa
aktarır; bootstrap dosyası ise sistem tanımını dışa aktarır. Ekosistem yükleyici,
seçilen proje dizininde önce `omnitron.config.ts`, ardından `.js`, sonra da `.mjs`
dosyasını arar. `loadEcosystemConfigFile` ile açıkça belirli bir dosya seçilebilir.
Daemon, her uygulamanın bootstrap dosyasını başlatma sırasında okur.

`apps/omnitron/src/config/` (`types.ts`, `define-ecosystem.ts`, `define-system.ts`,
`defaults.ts`) dosyalarına göre doğrulanmıştır.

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

Gözetmen (supervisor), izleme ve günlükleme bölümleri belirtilmediğinde kendi
varsayılan değerlerini kullanır.

### Fabrika fonksiyonları ve taze yapılandırma okumaları {#factories-and-fresh-configuration-reads}

Eşzamansız (async) bir fabrika fonksiyonu, derleme girdilerini çalışma zamanı
gizli bilgilerinden ayırabilir:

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

Varsayılan aşama `runtime`'dır. Standart sürüm oluşturucu `release` aşamasını
sağlar; örnekteki belirteci (token) okuması gerekmez. Örnekte seçilen uygulamanın
yine de bir bootstrap, betik veya tam sürüm referansı bildirmesi gerekir. Derleme
girdileri ve içe aktarılan kayıtlar [kaynak kabulü](./releases.md) sürecine dahil
edilir.

Her okuma, asıl dosyayı ve tam yerel içe aktarma grafiğini yeni, kısa ömürlü bir
süreç içinde değerlendirir. Geçişli (transitive) bir içe aktarmayı değiştirmek bir
sonraki yeniden yüklemede etkili olur; önceki bir seçimden kalan bir ESM veya
CommonJS önbelleği tutulmaz. TypeScript, `import.meta.url`, `createRequire`,
çağıran çalışma dizini ve geçerli ortam değişkenleri normal anlamlarını korur.
Göreli uygulama yolları daha sonra yapılandırma dizinine sabitlenir; açıkça
belirtilen mutlak `cwd` korunur.

Fabrika fonksiyonu düz bildirimsel nesneler, diziler ve sonlu ilkel değerler
döndürür. İsteğe bağlı `undefined` değerleri korunur. Sonuç içindeki
fonksiyonlar, erişimciler (accessors), sınıf örnekleri, döngüler, semboller ve
bigint değerleri sessizce kaldırılmak veya dönüştürülmek yerine reddedilir.
Yürütülebilir yaşam döngüsü kancalarını ekosistem sonucuna değil `defineSystem`
içine koyun. Bir fabrika fonksiyonu servis başlatmamalı veya denetleyicinin
`process.env` değerini değiştirmeye dayanmamalıdır: süreci okuma sonrasında
sonlanır. Yapılandırma, dosya sistemi ve ağ erişimine sahip güvenilir yürütülebilir
kod olmaya devam eder; bu yalıtım izinleri değil, tazeliği ve yaşam süresini
denetler.

```typescript
import { loadEcosystemConfig, loadEcosystemConfigFile } from '@omnitron-dev/omnitron/config';

const config = await loadEcosystemConfig(projectDirectory, 'runtime', { timeoutMs: 30_000 });
const build = await loadEcosystemConfigFile(configFile, 'release', { timeoutMs: 30_000 });
```

`EcosystemLoadOptions.timeoutMs` varsayılan olarak 60 saniyedir ve on dakikaya
kadar pozitif bir değer kabul eder. Tanım ve ekosistem okumaları aynı alt süreç
yaşam döngüsünü kullanır: çağıran, sonucu ve sürecin çıkışını bekler; bir son
süre okuyucuyu sonlandırır ve üst sürecin bağlantısının kesilmesi bekleyen
eşzamansız bir okumayı bitirir. Çıktı özeldir ve 1 MiB ile sınırlıdır; döndürülen
veri 16 MiB ile sınırlıdır. Hatalar sınırlı, kimlik bilgilerinden arındırılmış
bir neden ve sebep (cause) bilgisi saklar. İçe aktarma çıktısı CLI JSON çıktısını
kirletmez.

### Üst düzey alanlar — `IEcosystemConfig` {#top-level-fields--iecosystemconfig}

| Alan             | Tür                                                        | Zorunlu | Varsayılan                           |
| ---------------- | ---------------------------------------------------------- | :-----: | ------------------------------------ |
| `project`        | `string`                                                   |         | —                                    |
| `apps`           | `IEcosystemAppEntry[]`                                     |    ✓    | —                                    |
| `stacks`         | `Record<StackName, IStackConfig>`                          |         | —                                    |
| `infrastructure` | `InfrastructureConfig`                                     |         | —                                    |
| `gateway`        | `{ port?, configDir?, image? }`                            |         | port `8080`, image `openresty/openresty:alpine` |
| `supervision`    | `{ strategy, maxRestarts, window, backoff }`               |         | one_for_one / 5 / 60 000 ms / expo (`defineEcosystem` içinde isteğe bağlı, çözümlenmiş `IEcosystemConfig` üzerinde doldurulur) |
| `monitoring`     | `{ healthCheck, metrics }`                                 |         | 15 s / 5 s (`defineEcosystem` içinde isteğe bağlı, çözümlenmiş `IEcosystemConfig` üzerinde doldurulur) |
| `logging`        | `{ level, maxSize, maxFiles, compress, databaseRetentionDays }` |    | info / 50 MB / 10 / true / 14 days (`defineEcosystem` içinde isteğe bağlı, çözümlenmiş `IEcosystemConfig` üzerinde doldurulur) |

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
| `name`          | Benzersiz uygulama kimliği — tüm CLI komutları tarafından kullanılır      |
| `bootstrap`     | `cwd`'ye göreli veya mutlak kaynak ya da derlenmiş bootstrap yolu         |
| `script`        | Klasik bir `main.ts` dosyasının yolu (eski tek süreçli uygulamalar)       |
| `enabled`       | `false` değeri `startAll` sırasında bu uygulamayı atlar                   |
| `critical`      | `maxRestarts` sınırını aşan çökmeler **daemon**'u durdurur                |
| `dependsOn`     | Bu uygulamayı başlatmadan önce belirtilen uygulamaların sağlıklı olmasını bekler |
| `env`           | Süreç ortam değişkenlerinin üzerine birleştirilen uygulama düzeyi ortam değişkenleri |
| `cwd`           | Göreli yollar için temel dizin; otomatik olarak yapılandırmanın dizinine ayarlanır |
| `restartPolicy` | Ekosistem `supervision` ayarının uygulama bazında geçersiz kılınması (`afterExhaustion: 'manual' \| 'retry'` dahil) |
| `releaseFrom`   | Doğrulanmış bir üretici sürüm yapıtını içe aktaran `ReleaseArtifactReference` (`{ release, manifestSha256, app }`) |
| `releaseEntry` / `requestOnlyEntry` / `releaseRoot` | Sürüm tabanlı uygulamalar için derlenmiş giriş noktası, yalnızca istek doğrulama giriş noktası ve kurulu sınır kökü |
| `startupTimeout`| Başarısız sayılmadan önce hazır el sıkışması için maksimum ms (varsayılanlar: bootstrap alt süreçleri için `60_000` ms, klasik `script` uygulamaları için `30_000` ms) |
| `watch`         | Geliştirme modu dosya izleme: string=dizin; tam yapılandırma; veya `false` |
| `staticCheckoutFiles` | Yalnızca checkout tabanlı `omnitron sdk reattest` için uygun, klasik `watch: false` uygulamalarındaki `cwd`'ye göreli izlenen tam statik tarayıcı varlıkları (`.css`, `.png`, `.jpg`/`.jpeg`, `.webp`, `.gif`, `.ico`, `.woff`, `.woff2`) |

Bir ekosistem girdisi tek bir uygulamayı tanımlar. Kopya (replica) sayılarını
`defineSystem` içindeki bireysel süreç girdilerinde `processes[].instances` ile
bildirin; klasik bir `script` girdisi tek bir süreç başlatır. Uygulama genelinde
bir `instances` geçersiz kılma alanı yoktur. Mevcut bir yapılandırmadaki bir
dışı çarpan, istenenden daha az süreci sessizce başlatmak yerine yaşam döngüsü
değişikliklerinden önce reddedilir. Çalışma zamanında havuz boyutunu yeniden
ayarlamak `omnitron scale <app> <count> --process <pool>` komutunu kullanır ve
bildirilen topolojiyi yeniden yazmaz.

### `AppReadinessConfig` {#appreadinessconfig}

`probes` alanı benzersiz olarak adlandırılmış 1–16 kontrol içerir. `intervalMs`
(1–300 saniye, varsayılan 5 saniye) sonuçların yeniden kullanımını sınırlar;
`timeoutMs` (100 ms–10 saniye, varsayılan 3 saniye) her HTTP kontrolünü sınırlar.
HTTP probları `url`, isteğe bağlı başarılı `expectedStatus` ve 1–16 tam JSON skaler
alan içeren isteğe bağlı `expect` tanımlar. Klasik uygulama başına bir nabız
(heartbeat) probu, `cwd`'ye göreli `file` ve `maxAgeMs` (1 saniye–24 saat)
değerlerini bildirir. Birden fazla alan kontrolünü bu raporda birleştirin.
Bootstrap uygulamaları tamamlanan işleri `hooks.onHealthCheck` üzerinden bildirir.
Bkz. [hazır olma ve nabız kontrolü örnekleri](./diagnostics.md#classic-services-and-completed-work).

### `IWatchConfig` {#iwatchconfig}

```typescript
interface IWatchConfig {
  directory: string;        // relative to cwd or absolute
  include?:  string[];      // additional directories
  ignore?:   string[];      // whole path segments; merged with defaults
  debounce?: number;        // default 300 ms
}
```

Dosya sistemi izleyici tam yol segmentlerini karşılaştırır: `['test']` bir test dizinini hariç tutar; `['test/**']` bir glob değildir ve hiçbir segmentle eşleşmez. Varsayılanlar `node_modules`, `dist`, `.git` ve test dizinlerini içerir. Başlangıç (bootstrap) kaynak değişiklikleri, çalışma alanı kütüphaneleri de dahil olmak üzere derleyicinin içe aktarma grafiğini (import graph) kullanır. Her iki izleyici modu için [geliştirme reçetesine](./recipes.md) bakın.

İzleme (watch), paylaşılan bir sahip (owner) içindeki bir uygulama politikasıdır. Kurulu sürümler, diğer uygulamalar geliştirme modunu kullansa bile hem izleyicilerden hem de kaynak derlemesinden hariç tutulur. Bu sürümlerin `releaseRoot` değeri kurulu yürütme sınırını işaretler; başlatma makbuzları (launch receipts) ve bütünlük kontrolleri yine de dosyalarını doğrular. Sürüm kabulünü atlamak için bir kaynak girdisine `releaseRoot` eklemeyin.

`watch: false`, bir kaynak girdisi için otomatik yeniden derlemeyi ve yeniden başlatmayı engeller; açıkça yapılan bir yeniden başlatma ise güncel TypeScript kaynaklarını derlemeye devam eder. İzlemeyi devre dışı bırakmak izleyicinin sonlandırılmasını (disposal) bekler ve kuyruğa alınmış otomatik yeniden başlatmaları iptal eder. Etkinleştirilmesi ise, devre dışı olduğu süre boyunca yapılan değişiklikleri başka bir düzenlemeye gerek kalmadan uzlaştırır.

Bir yeniden başlatma işlemi uygulamayı zaten durduruyorken uygulama açıkça yeniden tanımlanırsa, birebir aynı yeniden tanımlamalar da dahil olmak üzere önceki yeniden başlatma isteği iptal edilir. Uygulama mevcut tanımıyla durdurulmuş olarak kalır; uygulamayı inceleyin ve açıkça başlatın. Uygulamanın tanımı değişmediğinde, yalnızca küresel izlemeyi devre dışı bırakmak zaten kabul edilmiş bir yeniden başlatmanın tamamlanmasına izin verir.

Kurulu bir yığını durdurmak ve sürdürmek, doğrulanmış sürümünü bu izleme politikasından bağımsız olarak korur. Bu garantiler güncel bir yürütme sahibi (execution owner) gerektirir; yalnızca denetleyiciyi (controller) güncellemek, daha eski bir sahibin içinde zaten yüklü olan izleyiciyi değiştiremez.

### `IStackConfig` {#istackconfig}

Bir yığın (stack), proje içinde bir ortamın kapsamını belirler. Başlatma ve otomatik kurtarma, etkin yığınları bağımsız olarak kabul eder: yerel Docker kullanılabilirliği, uzak bağlantıyı veya harici altyapı kullanan yığınları engellemez. Sağlama (provisioning) hataları etkilenen yığına bağlı kalır ve yığın bir ila on beş dakika arasında kendi üstel geri çekilme (exponential backoff) süresiyle yeniden dener. Çalışan ve performansı düşmüş (degraded) yığınlar uygulama denetimi (supervision) altında kalır; kurtarma işlemi bunları toptan yeniden başlatmaz.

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
| `type`            | `local` — tek ana bilgisayar; `remote` — tek uzak ana bilgisayar; `cluster` — çok düğümlü |
| `infrastructureOwnership` | `stack` (varsayılan) sağlama/göç (provisioning/migrations) işlemlerinin sahibidir; `controller` sahip olmayan (non-owning) oluşturulmuş bir düğüm tahsisidir; `external` açıkça yapılandırılmış mevcut servisleri kullanır |
| `managedOrigin`   | `controller` tahsisleri için zorunlu kaynak proje/yığın bağlaması; hiçbir zaman bir proje temel adından (basename) çıkarılmaz |
| `watch`           | Yönetilen kaynak uygulamalar için varsayılan `true`; gerektiğinde açıkça devre dışı bırakın |
| `nodes`           | `remote`/`cluster` için: `IStackNode` katılımcılarının listesi                      |
| `infrastructure`  | Ekosistem `infrastructure` yapılandırmasının yığın bazlı geçersiz kılınması         |
| `settings`        | Konteyner öneki, port kaydırmaları (offsets), ortam değişkenleri, günlük düzeyi     |
| `apps`            | `'all'` veya açık liste — bu yığında hangi ekosistem uygulamalarının çalışacağı     |
| `portRange`       | Bu aralık içinde yığın servisleri için otomatik port tahsis eder                     |
| `serviceOverrides`| Bildirilen altyapının servis bazlı geçersiz kılınması (harici ana bilgisayara yönlendirme vb.) |
| `capacity`        | `omnitron topology capacity` ve kademeli dağıtım (rolling-deployment) duraklatma kabulü tarafından kullanılan isteğe bağlı `StackCapacity` (`apps`, `peakConnections`, `peakRequestsPerSecond`, `connectionsPerNode`, `requestsPerSecondPerNode`, `headroomPercent`, `reserveNodes`, isteğe bağlı `monthlyCostPerHost`) |
| `release`         | `StackReleaseRequirements`: `mode`, `requiredGates`, `requiredProducerGates`, `requireOnRemote`, `verifiedOn`, `attest?: { provision?: boolean }` |
| `installedHandoff`| Alıcı-yerel doğrulanmış sürüm kurulum işaretçileri (devir RPC'si üzerinden asla sağlanmaz) |

Sahip olmayan (non-owning) modlar yalnızca yerel uygulama tahsisleri için geçerlidir. Açık uygulama bağlantı ayarlarını korur, yığın düzeyindeki altyapı bildirimlerini ve `serviceOverrides` ayarlarını reddeder ve diğer yığınlara ait olabilecek ekosistem altyapı varsayılanlarını yoksayar. Gereksinim keşfi, bir düğüme yedek servisler oluşturma veya bunların göçlerini (migrations) çalıştırma yetkisi vermez. Bkz. [altyapı sahipliği](./infrastructure.md#infrastructure-ownership).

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

Her uzak düğüm kendi omnitron arka plan servisini (daemon) çalıştırır (genellikle **slave** olarak). Ana (master) arka plan servisi, `OmnitronSync` servisi aracılığıyla durum replikasyonunu koordine eder.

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

Port kaydırmaları (offsets), `dev` ve `staging` yığınlarını aynı ana bilgisayarda yan yana çalıştırmanıza olanak tanır:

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
| `one_for_one`   | Yalnızca çöken uygulamayı yeniden başlatır; diğerleri çalışmaya devam eder |
| `one_for_all`   | Bir uygulama çöktüğünde tüm uygulamaları yeniden başlatır (atomik yığın yeniden başlatması) |
| `rest_for_one`  | Çöken uygulamayı + ondan sonra başlatılan her uygulamayı yeniden başlatır (basamaklı düzeltme) |

Varsayılanlar: `one_for_one` / `5` yeniden başlatma / `60 000` ms penceresi / üstel geri çekilme (exponential backoff) `{ initial: 1 000, max: 30 000, factor: 2 }`.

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
| `healthCheck.interval`    | Yoklamaların (probes) ne sıklıkla çalıştığı (varsayılan 15 s) |
| `healthCheck.timeout`     | Yoklama başına zaman aşımı (varsayılan 5 s)     |
| `metrics.interval`        | Örnekleme sıklığı (varsayılan 5 s)              |
| `metrics.historyMaxAge`   | Kalıcı geçmiş süresi (varsayılan `7d`); Titan süreyi doğrular. Sanal `storageRoots` içeren yönetilen ana düğümlerde (masters) `ControllerMetricsStorage`, ana bilgisayar rezervlerini korur ve arşiv sıklığını uyarlar ([gözlemlenebilirlik](./observability.md#virtual-host-reserve-protection)) |
| `metrics.retention`       | Eski sayısal ayar; kalıcı depoyu kontrol etmez  |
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

`maxSize` ve `maxFiles` diskteki döndürülen (rotated) **dosyaları** sınırlar. `databaseRetentionDays` ise **tabloyu** sınırlar — farklı bir hata moduna sahip farklı bir depolama alanıdır ve bu ayar var olana kadar tablonun hiçbir sınırı yoktu: geliştirme ana bilgisayarı 13 GB `logs` boyutuna ulaşmıştı. İki hafta, hafta sonu yaşanan bir olayı incelemek için yeterince uzun ve tablonun diskteki en büyük şey olmaktan çıkması için yeterince kısadır.

Saklama (retention) politikası satırları siler; dosyayı küçültmez. Postgres serbest bırakılan sayfaları tablonun içinde tutar ve yeniden kullanır, bu nedenle bir kez büyümüş olan bir tablo diskte büyük kalır — `doctor` bunu ayrı olarak `db.bloated` şeklinde raporlar ve `VACUUM FULL` veya `pg_repack` ile geri kazanmanızı söyler. Canlı satır sayısından çok daha büyük bir `logs` tablosu, saklamanın çalıştığı ve alanın yalnızca iade edilmediği anlamına gelir.

Arka plan servisi (daemon), aldığı yapılandırmada bu anahtar bulunmadığında saklamayı **kapatır** — toplayıcı içinde seçilecek yanlış bir varsayılan değer, kimsenin silinmesini istemediği geçmişi silebilir. Normal yolla yüklenen yapılandırmalar yukarıdaki varsayılanı taşır; elle oluşturulan bir yapılandırma ise taşımaz.

Uygulama bazlı geçersiz kılmalar `IAppDefinition.observability.logging` içinde yer alır (aşağıdaki `defineSystem` bölümüne bakın).

### `gateway` {#gateway}

```typescript
gateway: {
  port:      8080,
  configDir: 'infra/nginx',
  image:     'openresty/openresty:alpine',
}
```

Yapılandırıldığında, Omnitron her yığın için bir OpenResty/Lua ağ geçidi (gateway) konteyneri sağlar — ters vekil (reverse proxy), bakım modu (Redis üzerinden yönetilen), hız sınırlama (rate limiting) ve gelecekteki PoW captcha.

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
| `processes`      | `IProcessEntry[]` — en az 1 öğe içermelidir                                                                                         |    ✓     |
| `requires`       | `IAppRequirements` *(kullanımdan kaldırıldı; `config/default.json` içinde `omnitronConfig.infrastructure` kullanın)*                |          |
| `auth`           | Uygulama düzeyinde kimlik doğrulama yöneticisi / JWT yapılandırması                                                                 |          |
| `config`         | `{ sources?, envPrefix? }`                                                                                                          |          |
| `shutdown`       | `{ timeout?, priority?, drainConnections? }`                                                                                       |          |
| `hooks`          | `beforeCreate`, `afterCreate`, `beforeStart`, `afterStart`, `beforeStop`, `afterStop`, `onHealthCheck`                              |          |
| `omnitronConfig` | `OmnitronAppConfig` — bildirimsel altyapı (veritabanı, redis, s3, özel servisler)                                                   |          |
| `env`            | `Record<string, string>`                                                                                                            |          |
| `cwd`            | `string`                                                                                                                            |          |
| `observability`  | `{ metrics?, tracing?, logging? }`                                                                                                  |          |

### `IProcessEntry` — `defineSystem`'in kalbi {#iprocessentry--the-heart-of-definesystem}

Her girdi tam olarak bir fork (veya `instances > 1` olduğunda N fork'tan oluşan bir havuz) hâline gelir.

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

- `expose: true` — Omnitron bu süreçteki `@Service` üst verilerini otomatik olarak
  keşfeder ve uygulamanın özel Netron bağlamına bir proxy kaydeder. Havuzlar yük
  dengelemeli dağıtım kullanır; singleton'lar mevcut alt süreçlerini takip eder.
- `access: [...]` — bu sürecin ihtiyaç duyduğu Netron servis adlarının listesi.
  Bootstrap, proxy'leri `createToken('topology:{ServiceName}')` altında DI'a
  enjekte eder.

Servis adları tek bir uygulama başlatması içinde çözümlenir. Başka bir proje veya
stack'teki aynı adlar bağımsızdır; tek bir uygulama içinde yinelenen sağlayıcılar
başlatmayı başarısız kılar. Bkz. [uygulama servis izolasyonu](./topology.md#application-service-isolation).

`access`, enjekte edilen kardeş proxy'leri bildirir. Tek bir uygulamadaki süreçler,
uygulamanın özel servis ad alanını paylaşır. Bu kardeş süreçler arasında işletim
sistemi izolasyonu veya yöntem bazında yetkilendirme oluşturmaz.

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

Netron'u bu belirli süreçten söz konusu protokoller üzerinden dışa açmak için
`transports.http.port` veya `.websocket.port` değerini ayarlayın.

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

`auto` stratejisi `titan-pm` otomatik ölçekleyicisini kullanır — orkestratör
hedeflere göre worker ekler veya kaldırır (belirtilmediğinde varsayılan değerler:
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
doğrulama yapılandırmasını devralır.

### `OmnitronAppConfig` — bildirimsel altyapı (uygulama bazlı `config/default.json`) {#omnitronappconfig--declarative-infrastructure-per-app-configdefaultjson}

`bootstrap.ts` içinde değil, `config/default.json` içinde `omnitron` anahtarı
altında yer alır:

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
| `database`        | `boolean \| { dialect?, pool?, extensions?, dedicated? }` (`dedicated` okunmaz; her uygulama, stack'in paylaşılan PostgreSQL konteynerinde kendi veritabanını alır) |
| `redis`           | `boolean \| { prefix?, dedicated? }` (`dedicated` okunmaz; her uygulama, kendisine atanan bir DB indeksi ile stack'in Redis konteynerini paylaşır) |
| `s3`              | `boolean \| { bucket?, quota? }`                              |
| `services`        | `{ discovery?, notifications?, pricing? }`                    |
| `infrastructure`  | `Record<string, IServiceRequirement>` — özel konteynerler     |

`services`, daemon'ın sizin için sağladığı altyapı yerine otomatik olarak bağladığı
paylaşılan yetenekleri etkinleştirir:

| Bayrak | Bağladığı yetenek |
| ------ | ----------------- |
| `discovery` | Uygulamayı servis keşfine kaydeder |
| `notifications` | Uygulamayı bildirimler Redis veritabanına bağlar |
| `pricing` | `pricingRedis` enjekte eder — ana bilgisayar, bağlantı noktası, parola ve **pricing uygulamasının kendi Redis veritabanı indeksi** — böylece bu uygulama fiyat verilerini RPC üzerinden istemek yerine doğrudan kaynağından okuyabilir |

`pricing`, varlığının bilinmesi gereken özel bir bayraktır: tasarım gereği
uygulamalar arasıdır, veritabanı indeksi sizin tarafınızdan yazılmak yerine daemon
tarafından tahsis edilir ve başka hiçbir şey bir uygulamaya başka bir uygulamanın
Redis'ine bağlantı vermez.

Omnitron bunları okur, eksik altyapıyı sağlar ve çözümlenmiş ortam
değişkenlerini (`DATABASE_URL`, `REDIS_URL`, `SEARCH_URL`) başlangıçta
uygulamaya enjekte eder. Uygulama hiçbir zaman altyapı adreslerini koda gömmez.

→ Tam başvuru: [Altyapı](./infrastructure.md).

### Yaşam döngüsü kancaları {#lifecycle-hooks}

Uygulama ve süreç düzeyindeki `hooks` alanları aynı yapıya sahiptir:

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
kancası `Application.create` metoduna geçirilen yüklenmiş `ModuleConstructor`
nesnesinin birebir aynısını alır; böylece worker yerel bağlamaları ve
[`@omnitron-dev/omnitron/storage-bootstrap`](./infrastructure.md#storage-roots-and-batch-reservations)
çift paket (double-bundle) uyuşmazlıkları olmadan sınıf kimliğini paylaşır
(factory veya ad alanı geri dönüşlerinde mevcut değildir; tek argümanlı
`afterCreate(app)` kancaları uyumluluğunu korur). Şema doğruluk kontrolleri için
`beforeStart` kancasını; etkinleştirmeyi doğrulanmış worker ve yoklama (probe)
hazırlığına bağlamak için `prepare` kancasını (tek örnekli süreçlerde `afterStart`
yerine `activation: 'after-ready'` ile birlikte; herhangi bir süreç `activation`
bildirdiğinde varsayılan `shutdown.timeout` değeri `15_000` ms /
`PREPARED_SHUTDOWN_MS` olur); önbellek ön yüklemesi için `afterStart` kancasını ve
sağlık yoklamasına özel kontroller eklemek için `onHealthCheck` kancasını kullanın.
Eyleme geçirilebilir `message` değerlerine sahip adlandırılmış `checks` döndürün:
`details` gibi keyfî alanlar süreç sağlığı sözleşmesinin parçası değildir. Daemon,
kontrol adlarını ve mesajlarını hem CLI hem de Console için korur. Bkz.
[alan hazırlığı](./diagnostics.md#domain-readiness).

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

Özel rotalar, aynı HTTP aktarım katmanı üzerinde Netron ile dışa açılan
servislerin yanında yer alır.

## Daemon yapılandırması — `IDaemonConfig` (proje yapılandırması değil) {#daemon-config--idaemonconfig-not-project-config}

Daemon'ın kendi yapılandırması — yollar, bağlantı noktaları, rol, küme, gizli
anahtarlar, sağlık izleyicisi — `omnitron.config.ts` içinde **değildir**.
Varsayılanlar doğrudan gömülüdür (bkz. [Daemon / yapılandırma varsayılanları](./daemon.md#daemon-configuration)).
Desteklenen örnek ilkesini `~/.omnitron/config.json` (veya seçilen `OMNITRON_HOME`)
içinde kalıcı hâle getirin. CLI bayrakları ve ortam değişkenleri yalnızca açıkça
sundukları ayarları geçersiz kılar. Bunlar canlı değişiklikler değil, başlangıç
ayarlarıdır.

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

Örnek düzeyindeki üç ek ayar, `IDaemonConfig` üzerinde değil `SavedDaemonConfig`
(`~/.omnitron/config.json`) içinde saklanır: `webapp?: boolean` (Console
sunucusunun otomatik başlatılıp başlatılmayacağı), `releaseStore?: ReleaseStoreConfig`
(S3 uyumlu yapıt deposu `{ endpoint, bucket, region?, forcePathStyle?, prefix?, ssh?, accessKey: SecretRef, secretKey: SecretRef }`)
ve `storageRoots?: StorageRootPolicy` (`omnitron storage roots` tarafından
kaydedilen örnek yerel dosya sistemi kimlikleri; başlangıçta
`OMNITRON_STORAGE_VM_ROOT`, `OMNITRON_STORAGE_BACKING_ROOT` ve
`OMNITRON_STORAGE_SCRATCH_ROOT` ile beslenebilir, hiçbir zaman RPC ile görülebilen
daemon ayarlarıyla birleştirilmez ve sanal modda yapılandırıldığında yönetilen
ana düğümlerde [`ControllerMetricsStorage`](./observability.md#virtual-host-reserve-protection)
bileşenini de etkinleştirir).

### Veritabanı yedekleme ilkesi {#database-backup-policy}

Diğer ayarları ve özel dosya izinlerini koruyarak bu alanı daemon'ın mevcut
`config.json` dosyasıyla birleştirin:

```json
{
  "backups": {
    "databaseTimeoutMs": 1800000
  }
}
```

Değer, milisaniye cinsinden pozitif bir tam sayıdır ve en fazla `86400000`
(24 saat) olabilir. Belirtilmezse 30 dakika seçilir. Aynı süre bütçesi akışlar,
sıkıştırma ve kalıcı dosya yayınlama dâhil her yerel veya Docker PostgreSQL
dökümünü ve geri yüklemesini kapsar. Geçersiz değerler, yedekleme RPC'si ve
zamanlamalar kullanılabilir hâle gelmeden önce başlatmayı reddeder. S3 nesne
aktarımları ve Tor arşivleri bu ayarı kullanmaz.

Değiştirilen bir ilkeyi planlı bir yeniden başlatma veya gözden geçirilmiş bir
[arka uç değişimi](./backend-handoff.md) aracılığıyla yükleyin. Etkin
`databaseTimeoutMs` değerini ve son zamanlanmış geçişi
`omnitron backup schedules --json` ile okuyun. Süre sınırına büyüyen bir arşivi
yazmak için harcanan zaman da dâhildir. Süre dolduğunda tanılama çıktısı aşamayı
ve işlenen arşiv baytlarını raporlar. Gzip dökümü için bu sayı sıkıştırılmış
baytlardır. PostgreSQL, sıkıştırılmamış aktarım ilerlemesini ayrı olarak raporlar.
Bütçeyi artırırken depolamada tüm arşiv için yeterli alan olduğunu doğrulayın.
Bir geri yükleme süresi dolmadan önce uygulanan SQL veritabanında kalabilir. Bkz.
[yedekleme ve geri yükleme](./cli.md#backups).

#### Yerel veritabanlarını zamanlanmış dökümlerden hariç tutma {#scheduled-database-exclusions}

0.4.13 kaynağı, daemon'ın `config.json` dosyasına
`backups.scheduledDatabaseExclusions` alanını ekler. Bunu tam
`project/stack/database` hedeflerinden oluşan bir listeye ayarlayın.
`project/stack` adını taşıyan bir girdi, bu ana bilgisayardaki söz konusu stack
içinde bulunan her PostgreSQL veritabanını kapsar. Örneğin bir geliştirici,
mevcut saatlik zamanlama diğer veritabanlarını korumaya devam ederken yeniden
üretilebilir bir önbelleği ve geçici bir çalışma ortamını hariç tutabilir.

```json
{
  "backups": {
    "scheduledDatabaseExclusions": ["catalog/dev/cache", "catalog/scratch"]
  }
}
```

Belirtilmemiş veya boş bir liste tüm uygun veritabanlarını içerir. Daemon ilkeyi
başlangıçta zamanlanmış `all`, `full` ve tek veritabanlı geçişlere uygular.
Kontrol düzlemi, daemon durumu ve diğer kaynak yedeklemeleri normal kapsamlarını
korur. Gözden geçirilmiş bir yeniden başlatma veya arka uç değişiminden sonra
`omnitron backup schedules --json` komutu yüklenen hariç tutmaları, kapsadıkları
erişilebilir veritabanlarını ve her geçiş tarafından kaydedilen hariç tutmaları
gösterir. Manuel yedekleme ve geri yükleme hâlâ kayıtlı veritabanı kaynağını
kullanır. Zamanlanmış rotasyon, hariç tutulan bir veritabanına ait arşivleri
saklar. Ayrıca kayıtlı kaynakları bir hariç tutmayla eşleşebilecek eski arşivleri
de korur. Diğer veritabanları normal rotasyonlarını sürdürür.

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

`src/config/types.ts` içinde tanımlanmıştır — tam alan yapıları için oraya bakın
(`AggregatedHealthDto.apps[name]` ayrıca isteğe bağlı `observedAt` alanını içerir).
CLI ve web uygulaması bunları doğrudan tiplendirilmiş `DaemonClient` üzerinden tüketir.

## Doğrulama {#validation}

`defineSystem()`, modül yüklemesi sırasında `validateProcessTopology` kullanarak (ayrıca `@omnitron-dev/omnitron` ve `@omnitron-dev/omnitron/config` üzerinden de dışa aktarılır) eşzamanlı doğrulama yapar:

| Kontrol                                       | Fırlatılan Hata                                 |
| --------------------------------------------- | ----------------------------------------------- |
| `name` eksik veya string değil                | `DefineSystemError`                             |
| `processes` boş                               | `DefineSystemError('At least one process must be defined')` |
| Düz nesne olmayan veya numaralandırılamayan süreç tanımlayıcıları | `DefineSystemError` (`validateProcessTopology`) |
| `name` olmayan süreç                          | `DefineSystemError('Every process must have a name')` |
| `module` olmayan süreç                        | `DefineSystemError('Process X must have a module path')` |
| Yinelenen süreç adı                           | `DefineSystemError('Duplicate process name X')` |
| 1–65535 aralığında tam sayı olmayan HTTP portu | `DefineSystemError('Process X has invalid HTTP port N')` |
| 1–65535 aralığında tam sayı olmayan WebSocket portu | `DefineSystemError('Process X has invalid WebSocket port N')` |
| `instances > 1` ile sabit HTTP/WS portu veya çakışan bağlama adresleri (`0.0.0.0`, `[::]`, kurallılaştırılmış IPv6) | `DefineSystemError` (`validateProcessTopology`) |
| Geçersiz otomatik ölçeklendirme sınırları (`2 <= instances <= maxInstances` koşulunu sağlamalıdır) | `DefineSystemError` (`validateProcessTopology`) |
| `instances > 1` ile birlikte `activation: 'after-ready'`, eksik `hooks.prepare` veya `afterStart` ile birleştirilmiş kullanım | `DefineSystemError` (`validateProcessTopology`) |
| HTTP/WS portu olmayan bir süreçte `rateLimit` veya serileştirilemeyen ilke | `DefineSystemError` (`validateRateLimits`) |

Geçersiz yapılandırmalar `import('bootstrap.js')` aşamasında başarısız olur — daemon
hatayı yüzeye çıkarır ve uygulamayı `errored` olarak işaretler.

## Yükleyici davranışı {#loader-behaviour}

`loader.ts` içindeki `loadEcosystemConfig(cwd)`, `omnitron.config.ts`,
`omnitron.config.js` ve `omnitron.config.mjs` dosyalarını **doğrudan `cwd` içinde** arar —
üst dizinlere doğru tırmanmaz. `omnitron up` çalıştırıldığında çözümleme sırayla şunları kontrol eder:

1. Açıkça belirtilen `--config <path>`.
2. Proje kayıt defterinde açıkça belirtilen `--project <name>`.
3. `cwd` ile eşleşen kayıtlı proje (doğrudan `cwd` içinde `omnitron.config.ts`).
4. İlk kayıtlı proje, ardından `loadEcosystemConfig(cwd)`.

Proje dizinindeki `omnitron.stacks.json` dosyasına kaydedilen kullanıcı tanımlı
stack'ler, `omnitron.config.ts` içindeki bildirimlerin altına birleştirilir (ad
çakışmalarında `config.stacks` önceliklidir). `@omnitron-dev/omnitron/config` ayrıca
`createOmnitronConfigSchema(z)` (`config/default.json` içindeki `omnitron` bloğu için
Zod doğrulayıcısı), `loadEcosystemConfigSafe`, `ECOSYSTEM_CONFIG_NOT_FOUND`,
`DEFAULT_ECOSYSTEM`, `DEFAULT_PORTS`, `CLI_VERSION` ve `DAEMON_SERVICE_ID` öğelerini
de dışa aktarır.

`IEcosystemAppEntry` üzerindeki `cwd`, uygulamayı bildiren yapılandırmanın
dizinine otomatik olarak ayarlanır — uygulama girdisi içindeki göreceli yollar
daemon'ın çalışma dizinine değil proje köküne göre çözümlenir. Manuel olarak
geçersiz kılmak nadiren gerekir.

## Önerilen dizin yapısı {#recommended-layout}

:::filetree{title="my-monorepo/"}
- `omnitron.config.ts` — defineEcosystem({...})
- `apps/`
  - `api/`
    - `src/bootstrap.ts` — defineSystem({...})
    - `src/modules/http.module.ts`
    - `src/modules/worker.module.ts`
    - `config/default.json` — OmnitronAppConfig
    - `dist/bootstrap.js` — derlenmiş yapı
  - `ingest/`
- `infra/`
  - `nginx/` — ağ geçidi yapılandırmaları (ecosystem.gateway tarafından referans verilir)
- `package.json`
:::

## Kaçınılması gereken kalıplar {#anti-patterns}

- **Gizli bilgileri `omnitron.config.ts` içine koymak.** Bu dosya sürüm
  kontrolüne eklenir. `omnitron secret set` komutunu kullanın ve uygulama içinde
  `process.env` üzerinden okuyun.
- **Aynı uygulamada `bootstrap` ve `script` seçeneklerini karıştırmak.** Birini
  seçin: yeni kodlar için `bootstrap`, yalnızca eski klasik uygulamalar için
  `script`.
- **Stack'ler genelinde port numaralarını sabit kodlamak.** Dev / staging
  ortamlarının tek bir ana bilgisayarda bir arada çalışabilmesi için
  `portOffsets` kullanın.
- **`topology.expose` olmadan `instances > 1` kullanmak.** Havuz işçileri
  `expose` olmadan kardeş süreçlere görünmez. Ya bunu ekleyin ya da havuzu
  kaldırın.
- **Her yerde `critical: true` kullanmak.** Bu durumda tükenen herhangi bir
  yeniden başlatma döngüsü uygulamayı `crashed` olarak işaretler ve
  denetleyicisini tetikler (`one_for_all` / `rest_for_one` altında kardeş alt
  süreçleri devre dışı bırakır; daemon'ı veya ilgisiz uygulamaları sonlandırmaz).
  `critical` bayrağını yalnızca yokluğu stack'i gerçekten geçersiz kılan
  süreçler veya uygulamalar için ayırın.
- **`OmnitronAppConfig` kullanmak yerine altyapı eklemek için
  `config/default.json` dosyasını elle düzenlemek.** Şema doğrulanır —
  bildirimsel yaklaşım doğru yoldur.

## Etkileşimli SSH ilkesi {#interactive-ssh-policy}

`IDaemonConfig.terminal`, bir daemon'ı programatik olarak oluştururken veya başlatırken (`DaemonStartOptions`) `enabled`, `maxSessions`, `maxSessionsPerOwner`, `idleTimeoutMs`, `absoluteTimeoutMs` ve `disconnectTimeoutMs` alanlarını kabul eder. `omnitron.config.ts` dosyasından okunmaz. Bkz. [SSH ilkesi tablosu ve varsayılanlar](./terminal.md#session-lifetime-and-limits).


## Dosya çalışma alanı dışa aktarımları {#file-workspace-exports}

`~/.omnitron/config.json` içindeki `files`, düğüm başına yönetici dosya erişimini yapılandırır; bir proje ekosistemi ayarı değildir. Belirtilmezse `/` dosya sistemi daemon'ın işletim sistemi izinleri dahilinde dışa açılır. Dışa aktarımları devre dışı bırakmak için `enabled: false` veya `roots: []` ayarlayın. Açıkça belirtilen bir `roots` dizisi, varsayılanı `{ id, label, path, readOnly?, protectedPaths? }` girdileriyle değiştirir (kök başına köke göreceli en fazla 128 korumalı yol). Yapılandırma örnekleri ve sınırlar için bkz. [Dosya çalışma alanı](./files.md#configure-access-per-node).

## Ayrıca bkz. {#see-also}

- [Mimari](./architecture.md) — bu yapılandırmaların neleri yönettiği
- [Daemon](./daemon.md) — kendi yapılandırması ve yaşam döngüsü
- [Orkestratör](./orchestrator.md) — başlatma sırasında `defineSystem`
  bildiriminin dönüştüğü yapı
- [Altyapı](./infrastructure.md) — `OmnitronAppConfig` derinlemesine inceleme
- [CLI](./cli.md) — bu yapılandırmayı okuyan komutlar
