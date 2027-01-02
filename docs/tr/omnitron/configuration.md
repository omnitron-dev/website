---
sidebar_position: 7
id: "tr/omnitron/configuration"
slug: "/tr/docs/omnitron/configuration"
title: "Yapılandırma"
description: "omnitron.config.ts, defineEcosystem() ve defineSystem() içindeki tüm alanlar."
locale: "tr"
canonicalId: "omnitron/configuration"
canonicalSha256: "ac354c24f860d744"
---

# Yapılandırma {#configuration}

Bir depo, [birçok yığına sahip tek bir projedir](./projects.md). Paylaşılan uygulama tanımları için kök yapılandırmayı kullanın; ek yapılandırmalar, yeni projeler oluşturmadan adlandırılmış yığınlar ekleyebilir.

Omnitron iki dosya tarafından yönlendirilir:

| Dosya | Amaç | İçe Aktarılanlar |
| ----- | ---- | ---------------- |
| `omnitron.config.ts` (depo kökü) | **Ekosistem** — hangi uygulamaların bulunduğu, yığınlar, altyapı | `defineEcosystem({ ... })` |
| `apps/<name>/src/bootstrap.ts` (uygulama bazında) | **Sistem** — uygulamanın hangi süreçleri çalıştırdığı | `defineSystem({ ... })` |

Ekosistem, `default` olarak veri veya bir fabrika (factory) dışa aktarır; bootstrap ise kendi sistem tanımını dışa aktarır. Ekosistem yükleyici, seçili proje dizininde önce `omnitron.config.ts`, ardından `.js` ve sonra `.mjs` dosyalarını kontrol eder. `loadEcosystemConfigFile` ile açıkça belirli bir dosya seçilebilir. Arka plan servisi (daemon), başlatma sırasında her uygulamanın bootstrap dosyasını okur.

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

Yapılandırma bölümleri belirtilmediğinde gözetmen (supervisor), izleme (monitoring) ve günlükleme (logging) varsayılan değerlerini kullanır.

### Fabrikalar ve taze yapılandırma okumaları {#factories-and-fresh-configuration-reads}

Eşzamansız (async) bir fabrika, derleme girdilerini çalışma zamanı gizli anahtarlarından ayırabilir:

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

`runtime` varsayılan aşamadır. Standart sürüm oluşturucu `release` sağlar; örnekteki belirteci (token) okumasına gerek yoktur. Örnekte seçilen uygulamanın yine de bir bootstrap, betik veya tam sürüm referansı bildirmesi gerekir. Derleme girdileri ve içe aktarılan kayıtlar [kaynak kabulü](./releases.md) sürecine katılır.

Her okuma, gerçek dosyayı ve tam yerel içe aktarma grafiğini yeni, kısa ömürlü bir süreçte değerlendirir. Geçişli (transitive) bir içe aktarmayı değiştirmek bir sonraki yeniden yüklemede geçerli olur; önceki bir seçimden kalan ESM veya CommonJS önbelleği tutulmaz. TypeScript, `import.meta.url`, `createRequire`, çağrı yapan çalışma dizini ve geçerli ortam normal anlamlarını korur. Göreli uygulama yolları daha sonra yapılandırma dizinine bağlanır; açıkça belirtilen mutlak `cwd` korunur.

Fabrika, düz bildirimsel nesneler, diziler ve sonlu ilkel değerler döndürür. İsteğe bağlı `undefined` değerleri korunur. Sonuç içindeki işlevler, erişimciler (accessors), sınıf örnekleri, döngüler, semboller ve bigint değerleri sessizce kaldırılmak veya zorla dönüştürülmek yerine reddedilir. Çalıştırılabilir yaşam döngüsü kancalarını ekosistem sonucuna değil, `defineSystem` içine koyun. Bir fabrika servisleri başlatmamalı veya denetleyicinin `process.env` nesnesini değiştirmeye bel bağlamamalıdır: okuma tamamlandıktan sonra süreci sonlanır. Yapılandırma, dosya sistemi ve ağ erişimine sahip güvenilir yürütülebilir kod olmaya devam eder; bu yalıtım izinleri değil, tazeliği ve yaşam süresini denetler.

```typescript
import { loadEcosystemConfig, loadEcosystemConfigFile } from '@omnitron-dev/omnitron/config';

const config = await loadEcosystemConfig(projectDirectory, 'runtime', { timeoutMs: 30_000 });
const build = await loadEcosystemConfigFile(configFile, 'release', { timeoutMs: 30_000 });
```

`EcosystemLoadOptions.timeoutMs` varsayılan olarak 60 saniyedir ve on dakikaya kadar pozitif bir değer kabul eder. Tanım ve ekosistem okumaları aynı alt süreç yaşam döngüsünü kullanır: çağıran taraf sonucu ve sürecin çıkışını bekler, zaman aşımı okuyucuyu sonlandırır ve üst sürecin bağlantısının kesilmesi bekleyen eşzamansız bir okumayı sona erdirir. Çıktı özeldir ve 1 MiB ile sınırlıdır; döndürülen veri 16 MiB ile sınırlıdır. Hatalar, kimlik bilgileri sansürlenmiş sınırlı bir neden ve sebep bilgisini saklar. İçe aktarma çıktısı CLI JSON çıktısını kirletmez.

### Üst düzey alanlar — `IEcosystemConfig` {#top-level-fields--iecosystemconfig}

| Alan             | Tür                                                             | Zorunlu | Varsayılan                           |
| ---------------- | --------------------------------------------------------------- | :-----: | ------------------------------------ |
| `project`        | `string`                                                        |         | —                                    |
| `apps`           | `IEcosystemAppEntry[]`                                          |    ✓    | —                                    |
| `stacks`         | `Record<StackName, IStackConfig>`                               |         | —                                    |
| `infrastructure` | `InfrastructureConfig`                                          |         | —                                    |
| `gateway`        | `{ port?, configDir?, image? }`                                 |         | port `8080`, imaj `openresty/openresty:alpine` |
| `supervision`    | `{ strategy, maxRestarts, window, backoff }`                    |         | one_for_one / 5 / 60 000 ms / expo (`defineEcosystem` içinde isteğe bağlı, çözümlenmiş `IEcosystemConfig` üzerinde doldurulur) |
| `monitoring`     | `{ healthCheck, metrics }`                                      |         | 15 sn / 5 sn (`defineEcosystem` içinde isteğe bağlı, çözümlenmiş `IEcosystemConfig` üzerinde doldurulur) |
| `logging`        | `{ level, maxSize, maxFiles, compress, databaseRetentionDays }` |         | info / 50 MB / 10 / true / 14 gün (`defineEcosystem` içinde isteğe bağlı, çözümlenmiş `IEcosystemConfig` üzerinde doldurulur) |

`StackName`, `'dev' | 'test' | 'staging' | 'prod' | string` türündedir.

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
}
```

| Alan            | Amaç                                                                      |
| --------------- | ------------------------------------------------------------------------- |
| `name`          | Benzersiz uygulama kimliği — her CLI komutu tarafından kullanılır          |
| `bootstrap`     | `cwd` dizinine göreli veya mutlak kaynak ya da derlenmiş bootstrap yolu   |
| `script`        | Klasik bir `main.ts` dosyasının yolu (eski tek süreçli uygulamalar)       |
| `enabled`       | `false` değeri `startAll` sırasında bu uygulamayı atlar                   |
| `critical`      | `maxRestarts` sınırını aşan çökme **arka plan servisini (daemon)** durdurur |
| `dependsOn`     | Bu uygulamayı başlatmadan önce belirtilen uygulamaların sağlıklı bildirim vermesini bekler |
| `env`           | Süreç ortamının (process env) üzerine birleştirilen uygulama düzeyi ortam değişkenleri |
| `cwd`           | Göreli yollar için temel dizin; otomatik olarak yapılandırma dizinine ayarlanır |
| `restartPolicy` | Ekosistem `supervision` ayarının uygulama bazlı geçersiz kılınması (`afterExhaustion: 'manual' \| 'retry'` dahil) |
| `releaseFrom`   | Doğrulanmış bir üretici sürüm yapıtını içe aktaran `ReleaseArtifactReference` (`{ release, manifestSha256, app }`) |
| `releaseEntry` / `requestOnlyEntry` / `releaseRoot` | Sürüm destekli uygulamalar için derlenmiş giriş noktası, yalnızca istek doğrulama girişi ve kurulu sınır kökü |
| `startupTimeout`| Başarısız sayılmadan önce hazır el sıkışması için azami milisaniye (varsayılanlar: bootstrap alt süreçleri için `60_000` ms, klasik `script` uygulamaları için `30_000` ms) |
| `watch`         | Geliştirme modu dosya izleme: string=dizin; tam yapılandırma; veya `false` |
| `staticCheckoutFiles` | Yalnızca checkout tabanlı `omnitron sdk reattest` için uygun klasik `watch: false` uygulamalarında `cwd` dizinine göreli tam izlenen statik tarayıcı varlıkları (`.css`, `.png`, `.jpg`/`.jpeg`, `.webp`, `.gif`, `.ico`, `.woff`, `.woff2`) |

Bir ekosistem girdisi tek bir uygulamayı tanımlar. Kopya sayılarını `processes[].instances` ile tekil `defineSystem` süreç girdileri üzerinde bildirin; klasik bir `script` girdisi tek bir süreç başlatır. Uygulama genelinde bir `instances` geçersiz kılma seçeneği yoktur. Mevcut bir yapılandırmadaki birden farklı bir çarpan, istendiğinden daha az süreci sessizce başlatmak yerine yaşam döngüsü değişikliklerinden önce reddedilir. Çalışma zamanı havuz yeniden boyutlandırması `omnitron scale <app> <count> --process <pool>` komutunu kullanır ve bildirilen topolojiyi yeniden yazmaz.

### `AppReadinessConfig` {#appreadinessconfig}

`probes` benzersiz olarak adlandırılmış 1–16 denetim içerir. `intervalMs` (1–300 saniye, varsayılan 5 saniye) sonucun yeniden kullanım süresini sınırlar; `timeoutMs` (100 ms–10 saniye, varsayılan 3 saniye) her HTTP denetimini sınırlar. HTTP probları `url`, isteğe bağlı başarılı `expectedStatus` ve 1–16 tam JSON skaler alan içeren isteğe bağlı `expect` bildirir. Klasik uygulama başına bir kalp atışı (heartbeat) probu, `cwd` dizinine göreli `file` ve `maxAgeMs` (1 saniye–24 saat) bildirir. Birden fazla alan denetimini bu raporda birleştirin. Bootstrap uygulamaları tamamlanan işi `hooks.onHealthCheck` üzerinden bildirir. Bkz. [hazırlık ve kalp atışı örnekleri](./diagnostics.md#classic-services-and-completed-work).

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
dizinini hariç tutar; `['test/**']` bir glob değildir ve hiçbir segmentle eşleşmez. Varsayılanlar arasında
`node_modules`, `dist`, `.git` ve test dizinleri yer alır. Bootstrap kaynak değişiklikleri,
çalışma alanı (workspace) kütüphaneleri dahil olmak üzere derleyicinin içe aktarma grafiğini (import graph) kullanır. Her iki
izleyici modu için [geliştirme tarifine](./recipes.md) bakın.

Watch, paylaşılan bir sahip (owner) içindeki bir uygulama politikasıdır. Kurulu sürümler (releases),
diğer uygulamalar geliştirme modunu kullansa bile hem izleyicilerden hem de kaynak
derlemesinden hariç tutulur. `releaseRoot` alanları kurulu yürütme sınırını işaretler;
başlatma makbuzları (launch receipts) ve bütünlük kontrolleri dosyalarını doğrulamaya devam eder. Sürüm kabulünü (release admission)
atlamak için bir kaynak girdisine `releaseRoot` eklemeyin.

`watch: false` bir kaynak girdisi için otomatik yeniden derlemeyi ve yeniden başlatmayı bastırır;
açık bir yeniden başlatma yine de mevcut TypeScript kaynaklarını derler. Watch özelliğini devre dışı bırakmak,
izleyicinin sonlandırılmasını bekler ve sıraya alınmış otomatik yeniden başlatmaları iptal eder. Etkinleştirmek ise
başka bir düzenleme gerektirmeden, devre dışı bırakıldığı süre boyunca yapılan değişiklikleri uzlaştırır.

Bir yeniden başlatma işlemi uygulamayı durdururken uygulama açıkça yeniden tanımlanırsa,
özdeş bir yeniden tanımlama dahil olmak üzere önceki yeniden başlatma isteği iptal edilir.
Uygulama mevcut tanımıyla durdurulmuş olarak kalır; onu inceleyin ve açıkça
başlatın. Yalnızca genel watch özelliğini devre dışı bırakmak, uygulamanın tanımı değişmediğinde
halihazırda kabul edilmiş bir yeniden başlatmanın tamamlanmasına izin verir.

Kurulu bir yığını (stack) durdurmak ve sürdürmek, doğrulanan sürümünü bu watch politikasından
bağımsız olarak korur. Bu garantiler güncel bir yürütme sahibi (execution owner) gerektirir; yalnızca
denetleyiciyi (controller) güncellemek, daha eski bir sahibin içinde halihazırda yüklenmiş olan izleyiciyi değiştiremez.

### `IStackConfig` {#istackconfig}

Bir yığın (stack), bir proje içindeki bir ortamı kapsar. Başlatma (boot) ve otomatik kurtarma,
etkinleştirilmiş yığınları bağımsız olarak kabul eder: yerel Docker erişilebilirliği,
uzak bağlantıları veya harici altyapı kullanan yığınları engellemez. Sağlama (provisioning) hataları
etkilenen yığına bağlı kalır ve bu yığın bir ila on beş dakika arasında kendi üstel geri çekilmesiyle (exponential backoff)
yeniden dener. Çalışan ve bozulmuş (degraded) yığınlar uygulama denetimi (supervision) altında kalır;
kurtarma işlemi bunları toptan yeniden başlatmaz.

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
| ---- | ---- |
| `type` | `local` — tek ana bilgisayar (host); `remote` — tek uzak ana bilgisayar; `cluster` — çok düğümlü (multi-node) |
| `infrastructureOwnership` | `stack` (varsayılan) sağlama/migrasyon sahipliğini üstlenir; `controller` üretilmiş ve sahip olmayan (non-owning) bir düğüm tahsisidir; `external` açıkça yapılandırılmış mevcut servisleri kullanır |
| `managedOrigin` | `controller` tahsisleri için zorunlu kaynak proje/yığın bağlamı; hiçbir zaman proje temel adından (basename) çıkarsanmaz |
| `watch` | Yönetilen kaynak uygulamalar için varsayılan `true`; gerektiğinde açıkça devre dışı bırakın |
| `nodes` | `remote`/`cluster` için: `IStackNode` katılımcılarının listesi |
| `infrastructure` | Ekosistem `infrastructure` yapılandırmasının yığın bazında geçersiz kılınması |
| `settings` | Konteyner öneki, port ofsetleri, ortam değişkenleri (env), günlük (log) düzeyi |
| `apps` | `'all'` veya açık liste — bu yığında hangi ekosistem uygulamalarının çalışacağı |
| `portRange` | Yığın servisleri için bu aralık içinde otomatik port tahsisi |
| `serviceOverrides` | Bildirilen altyapının servis bazında geçersiz kılınması (harici ana bilgisayara yönlendirme vb.) |
| `capacity` | `omnitron topology capacity` ve sıralı dağıtım (rolling-deployment) duraklatma kabulü tarafından kullanılan isteğe bağlı `StackCapacity` (`apps`, `peakConnections`, `peakRequestsPerSecond`, `connectionsPerNode`, `requestsPerSecondPerNode`, `headroomPercent`, `reserveNodes`, isteğe bağlı `monthlyCostPerHost`) |
| `release` | `StackReleaseRequirements`: `mode`, `requiredGates`, `requiredProducerGates`, `requireOnRemote`, `verifiedOn`, `attest?: { provision?: boolean }` |
| `installedHandoff` | Alıcı yerelinde doğrulanmış sürüm kurulum işaretçileri (devir RPC'si üzerinden hiçbir zaman gönderilmez) |

Sahip olmayan (non-owning) modlar yalnızca yerel uygulama tahsisleri için geçerlidir. Açık uygulama bağlantı ayarlarını korurlar, yığın düzeyindeki altyapı bildirimlerini ve `serviceOverrides` alanlarını reddederler ve diğer yığınlara ait olabilecek ekosistem altyapı varsayılanlarını yok sayarlar. Gereksinim keşfi, bir düğüme yedek servisler oluşturma veya bunların migrasyonlarını çalıştırma yetkisi vermez. Bkz. [altyapı sahipliği](./infrastructure.md#infrastructure-ownership).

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

Her uzak düğüm kendi omnitron arka plan servisini (daemon) çalıştırır (genellikle
**slave** olarak). Ana (master) daemon, durum çoğaltmasını
`OmnitronSync` servisi aracılığıyla koordine eder.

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

Port ofsetleri, `dev` ve `staging` yığınlarını aynı ana bilgisayarda yan yana
çalıştırmanıza olanak tanır:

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
| `one_for_one` | Yalnızca çöken uygulamayı yeniden başlatır; diğerleri çalışmaya devam eder |
| `one_for_all` | Bir uygulama çöktüğünde tüm uygulamaları yeniden başlatır (atomik yığın yeniden başlatması) |
| `rest_for_one` | Çöken uygulamayı + ondan sonra başlatılan her uygulamayı yeniden başlatır (basamaklı onarım) |

Varsayılanlar: `one_for_one` / `5` yeniden başlatma / `60 000` ms pencere /
üstel geri çekilme `{ initial: 1 000, max: 30 000, factor: 2 }`.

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
| `healthCheck.interval` | Yoklamaların (probes) ne sıklıkla çalışacağı (varsayılan 15 sn) |
| `healthCheck.timeout` | Yoklama başına zaman aşımı süresi (varsayılan 5 sn) |
| `metrics.interval` | Örnekleme sıklığı (varsayılan 5 sn) |
| `metrics.historyMaxAge` | Kalıcı geçmiş saklama süresi (varsayılan olarak `7d`); Titan süreyi doğrular. Sanal `storageRoots` kullanan yönetilen ana düğümlerde `ControllerMetricsStorage` ana bilgisayar rezervlerini korur ve arşivleme sıklığını uyarlar ([gözlemlenebilirlik](./observability.md#virtual-host-reserve-protection)) |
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
`databaseRetentionDays` ise **tabloyu** sınırlar — farklı bir arıza moduna sahip
farklı bir depodur ve bu ayar eklenene kadar tablonun hiçbir sınırı yoktu:
geliştirme ana bilgisayarı 13 GB `logs` boyutuna ulaşmıştı. İki hafta, hafta sonundaki
bir olayı incelemek için yeterince uzun ve tablonun diskteki en büyük şey
olmasını durduracak kadar kısadır.

Saklama süresi (retention) satırları siler; dosyayı küçültmez. Postgres serbest bırakılan
sayfaları tablo içinde tutar ve yeniden kullanır; bu nedenle bir kez büyümüş olan bir tablo
diskte büyük kalmaya devam eder — `doctor` bunu ayrı olarak `db.bloated` şeklinde raporlar ve
alanı `VACUUM FULL` veya `pg_repack` ile geri kazanmanızı söyler. Canlı satır sayısından çok daha büyük
bir `logs` tablosu, saklama politikasının çalıştığı ve alanın yalnızca işletim sistemine
iade edilmediği anlamına gelir.

Daemon, aldığı yapılandırmada bu anahtar bulunmadığında saklama süresini **kapatır** —
toplayıcı (collector) içinde seçilecek yanlış bir varsayılan değer, kimsenin silmesini istemediği
geçmiş verileri silebilirdi. Normal yolla yüklenen yapılandırmalar yukarıdaki varsayılan değeri
taşır; elle oluşturulan bir yapılandırma ise taşımaz.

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

Yapılandırıldığında Omnitron, her yığın için bir OpenResty/Lua ağ geçidi (gateway)
konteyneri sağlar — ters vekil (reverse proxy), bakım modu (Redis üzerinden
yönetilen), hız sınırlama (rate limiting), gelecekteki PoW captcha.

## `defineSystem(definition)` — uygulama başına `bootstrap.ts` {#definesystemdefinition--per-app-bootstrapts}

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
| `processes`      | `IProcessEntry[]` — ≥ 1 öğe içermelidir                                                                                             |    ✓    |
| `requires`       | `IAppRequirements` *(kullanımdan kaldırıldı; `config/default.json` içinde `omnitronConfig.infrastructure` kullanın)*              |         |
| `auth`           | Uygulama düzeyinde kimlik doğrulama yöneticisi / JWT yapılandırması                                                                 |         |
| `config`         | `{ sources?, envPrefix? }`                                                                                                          |         |
| `shutdown`       | `{ timeout?, priority?, drainConnections? }`                                                                                        |         |
| `hooks`          | `beforeCreate`, `afterCreate`, `beforeStart`, `afterStart`, `beforeStop`, `afterStop`, `onHealthCheck`                              |         |
| `omnitronConfig` | `OmnitronAppConfig` — bildirimsel altyapı (veritabanı, redis, s3, özel servisler)                                                   |         |
| `env`            | `Record<string, string>`                                                                                                            |         |
| `cwd`            | `string`                                                                                                                            |         |
| `observability`  | `{ metrics?, tracing?, logging? }`                                                                                                  |         |

### `IProcessEntry` — `defineSystem`'in kalbi {#iprocessentry--the-heart-of-definesystem}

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

- `expose: true` — Omnitron bu süreçten `@Service` üstverisini otomatik olarak keşfeder ve uygulamanın özel Netron bağlamına bir proxy kaydeder. Havuzlar yük dengelemeli dağıtım kullanır; singleton'lar ise mevcut alt süreçlerini takip eder.
- `access: [...]` — bu sürecin ihtiyaç duyduğu Netron servis adlarının listesi. Bootstrap, proxy'leri `createToken('topology:{ServiceName}')` altında DI'a enjekte eder.

Servis adları tek bir uygulama başlatması içinde çözümlenir. Başka bir projede veya yığındaki (stack) aynı adlar birbirinden bağımsızdır; tek bir uygulama içindeki yinelenen sağlayıcılar başlatmayı başarısız kılar. Bkz. [uygulama servis izolasyonu](./topology.md#application-service-isolation).

`access`, enjekte edilen kardeş proxy'leri bildirir. Tek bir uygulamadaki süreçler kendi özel servis ad alanını paylaşır. Bu durum, bu kardeş süreçler arasında işletim sistemi izolasyonu veya metot bazında yetkilendirme oluşturmaz.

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

Bu belirli süreçten Netron'u söz konusu protokoller üzerinden dışa açmak için `transports.http.port` veya `.websocket.port` değerini ayarlayın.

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

`auto` stratejisi `titan-pm` otomatik ölçeklendiricisini kullanır — orkestratör hedeflere göre worker'lar ekler veya kaldırır (belirtilmediğinde varsayılan olarak `maxInstances: instances * 4`, `targetCPU: 70`, `targetMemory: 80`, `queueThreshold: 10` ve `cooldownPeriod: 30_000` kullanılır). `fixed`, yükten bağımsız olarak bildirilen `instances` sayısını korur.

#### Süreç bazında kimlik doğrulama {#per-process-auth}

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

`auth: false` açıkça devre dışı bırakır; belirtilmediğinde uygulamanın kimlik doğrulamasını devralır.

### `OmnitronAppConfig` — bildirimsel altyapı (uygulama başına `config/default.json`) {#omnitronappconfig--declarative-infrastructure-per-app-configdefaultjson}

`bootstrap.ts` içinde değil, `config/default.json` dosyasında `omnitron` anahtarı altında yer alır:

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
| `database`        | `boolean \| { dialect?, pool?, extensions?, dedicated? }` (`dedicated` okunmaz; her uygulama yığının paylaşılan PostgreSQL konteynerinde kendi veritabanını alır) |
| `redis`           | `boolean \| { prefix?, dedicated? }` (`dedicated` okunmaz; her uygulama atanan bir DB indeksi ile yığının Redis konteynerini paylaşır) |
| `s3`              | `boolean \| { bucket?, quota? }`                              |
| `services`        | `{ discovery?, notifications?, pricing? }`                    |
| `infrastructure`  | `Record<string, IServiceRequirement>` — özel konteynerler     |

`services`, daemon'un sizin için tedarik ettiği altyapı yerine sizin adınıza bağladığı paylaşılan yetenekleri etkinleştirir:

| Bayrak | Bağladığı bileşen |
| ------ | ----------------- |
| `discovery` | Uygulamayı servis keşfine (service discovery) kaydeder |
| `notifications` | Uygulamayı bildirimler Redis veritabanına bağlar |
| `pricing` | `pricingRedis` bilgisini — ana makine, port, parola ve **fiyatlandırma uygulamasının kendi Redis veritabanı indeksini** — enjekte eder; böylece bu uygulama RPC üzerinden sormak yerine fiyat verilerini doğrudan kaynaktan okuyabilir |

`pricing` varlığını bilmeye değer olan seçenektir: tasarımı gereği uygulamalar arasıdır, veritabanı indeksi sizin tarafınızdan yazılmak yerine daemon tarafından tahsis edilir ve başka hiçbir şey bir uygulamaya başka bir uygulamanın Redis'ine bağlantı sağlamaz.

Omnitron bunları okur, eksik altyapıyı tedarik eder ve çözümlenen ortam değişkenlerini (`DATABASE_URL`, `REDIS_URL`, `SEARCH_URL`) başlatma sırasında uygulamaya enjekte eder. Uygulama hiçbir zaman altyapı adreslerini koda sabit olarak gömmez.

→ Tam başvuru kılavuzu: [Altyapı](./infrastructure.md).

### Yaşam döngüsü kancaları {#lifecycle-hooks}

Uygulama ve süreç düzeyindeki `hooks` aynı yapıyı taşır:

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

Süreç düzeyindeki kancalar uygulama düzeyindekileri geçersiz kılar. Sınıf modülü girdileri için (adlandırılmış dışa aktarımlar dahil), `afterCreate(app, RootModule)` kancası `Application.create` metoduna geçirilen tam olarak yüklenmiş `ModuleConstructor` nesnesini alır; böylece worker'a özgü bağlamalar ve [`@omnitron-dev/omnitron/storage-bootstrap`](./infrastructure.md#storage-roots-and-batch-reservations) çift paketleme (double-bundle) uyuşmazlıkları olmadan sınıf kimliğini paylaşır (factory veya namespace geri dönüşleri için mevcut değildir; mevcut tek argümanlı `afterCreate(app)` kancaları uyumluluğunu korur). Şema doğrulama kontrolleri için `beforeStart` kancasını; aktivasyonu doğrulanmış worker ve yoklama (probe) hazırlığına bağlamak için (`afterStart` yerine tek örneklemli süreçlerde `activation: 'after-ready'` ile) `prepare` kancasını (herhangi bir süreç `activation` bildirdiğinde varsayılan `shutdown.timeout` değeri `15_000` ms / `PREPARED_SHUTDOWN_MS` olur); önbellek ısıtma için `afterStart` kancasını; sağlık yoklamasına özel kontroller sunmak için `onHealthCheck` kancasını kullanın. Eyleme geçirilebilir `message` değerlerine sahip adlandırılmış `checks` döndürün: `details` gibi rastgele alanlar süreç sağlık sözleşmesinin parçası değildir. Daemon, hem CLI hem de Console için kontrol adlarını ve mesajlarını korur. Bkz. [alan hazırlığı](./diagnostics.md#domain-readiness).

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

Özel rotalar, aynı HTTP aktarım katmanı üzerinde Netron ile dışa açılan servislerin yanında yer alır.

## Daemon yapılandırması — `IDaemonConfig` (project-config değildir) {#daemon-config--idaemonconfig-not-project-config}

Daemon'un kendi yapılandırması — yollar, portlar, rol, küme, gizli anahtarlar (secrets), sağlık izleyicisi — `omnitron.config.ts` içinde **yer almaz**. Varsayılanlar yerleşiktir (bkz. [Daemon / yapılandırma varsayılanları](./daemon.md#daemon-configuration)). Desteklenen örnek politikasını `~/.omnitron/config.json` (veya seçilen `OMNITRON_HOME`) içinde kalıcı hale getirin. CLI bayrakları ve ortam değişkenleri yalnızca açıkça dışa açtıkları ayarları geçersiz kılar. Bunlar çalışma anı değişiklikleri değil, başlangıç ayarlarıdır.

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

Örnek düzeyinde üç ek ayar, `IDaemonConfig` üzerinde değil `SavedDaemonConfig` (`~/.omnitron/config.json`) içinde saklanır: `webapp?: boolean` (Console sunucusunun otomatik olarak başlatılıp başlatılmayacağı), `releaseStore?: ReleaseStoreConfig` (S3 uyumlu artifact deposu `{ endpoint, bucket, region?, forcePathStyle?, prefix?, ssh?, accessKey: SecretRef, secretKey: SecretRef }`) ve `storageRoots?: StorageRootPolicy` (`omnitron storage roots` tarafından kaydedilen örneğe yerel dosya sistemi kimlikleri; başlangıçta `OMNITRON_STORAGE_VM_ROOT`, `OMNITRON_STORAGE_BACKING_ROOT` ve `OMNITRON_STORAGE_SCRATCH_ROOT` ile tohumlanabilir, RPC üzerinden görünen daemon ayarlarına asla birleştirilmez ve sanal modda yapılandırıldığında yönetilen master'lar üzerinde [`ControllerMetricsStorage`](./observability.md#virtual-host-reserve-protection) bileşenini de etkinleştirir).

### Veritabanı yedekleme politikası {#database-backup-policy}

Bu alanı, diğer ayarları ve özel dosya izinlerini koruyarak daemon'un mevcut `config.json` dosyasına birleştirin:

```json
{
  "backups": {
    "databaseTimeoutMs": 1800000
  }
}
```

Değer, milisaniye cinsinden pozitif bir tam sayıdır ve en fazla `86400000` (24 saat) olabilir. Belirtilmezse 30 dakika seçilir. Aynı süre bütçesi, akışlar, sıkıştırma ve dayanıklı dosya yayınlama dahil olmak üzere her yerel veya Docker PostgreSQL dökümünü (dump) ve geri yüklemesini kapsar. Geçersiz değerler, yedekleme RPC'si ve zamanlamaları kullanılabilir hale gelmeden önce başlatmayı reddeder. S3 nesne aktarımları ve Tor arşivleri bu ayarı kullanmaz.

Değiştirilen bir politikayı planlı bir yeniden başlatma veya gözden geçirilmiş bir [arka uç değişimi](./backend-handoff.md) yoluyla yükleyin. Etkin `databaseTimeoutMs` değerini ve son zamanlanmış geçişi `omnitron backup schedules --json` ile okuyun. Zaman aşımı sınırı, büyüyen bir arşivin yazılmasına harcanan süreyi de içerir. Süre dolduğunda, tanılama çıktısı aşamayı ve işlenen arşiv baytlarını raporlar. Gzip dökümü için bu sayı sıkıştırılmış bayt cinsindendir. PostgreSQL sıkıştırılmamış aktarım ilerlemesini ayrıca raporlar. Bütçeyi artırırken depolamada tüm arşiv için yer bulunduğunu doğrulayın. Geri yükleme süresi dolmadan önce uygulanan SQL ifadeleri veritabanında kalabilir. Bkz. [yedekleme ve geri yükleme](./cli.md#backups).

#### Yerel veritabanlarını zamanlanmış dökümlerden hariç tutma {#scheduled-database-exclusions}

0.4.13 sürümü, daemon'un `config.json` dosyasına `backups.scheduledDatabaseExclusions` alanını ekler. Bunu tam `project/stack/database` hedeflerinin bir listesine ayarlayın. `project/stack` adını taşıyan bir girdi, bu ana makinedeki o yığında bulunan her PostgreSQL veritabanını kapsar. Örneğin bir geliştirici, mevcut saatlik zamanlama diğer veritabanlarını korumaya devam ederken yeniden üretilebilir bir önbelleği ve bir karalama (scratch) ortamını hariç tutabilir.

```json
{
  "backups": {
    "scheduledDatabaseExclusions": ["catalog/dev/cache", "catalog/scratch"]
  }
}
```

Belirtilmemiş veya boş bir liste, uygun olan her veritabanını içerir. Daemon bu politikayı başlangıçta zamanlanmış `all`, `full` ve tek veritabanlı geçişlere uygular. Kontrol düzlemi, daemon durumu ve diğer kaynak yedeklemeleri normal kapsamlarını korur. Gözden geçirilmiş bir yeniden başlatma veya arka uç değişiminden sonra `omnitron backup schedules --json` komutu; yüklenen hariç tutmaları, bunların kapsadığı erişilebilir veritabanlarını ve her geçiş tarafından kaydedilen hariç tutmaları gösterir. Manuel yedekleme ve geri yükleme hâlâ kaydedilen veritabanı kaynağını kullanır. Zamanlanmış döndürme (rotation), hariç tutulan bir veritabanına ait arşivleri saklar. Ayrıca, kaydedilen kaynakları bir hariç tutma kuralıyla eşleşebilecek durumdaysa eski arşivleri de korur. Diğer veritabanları normal döndürme kurallarını sürdürür.

## Çalışma zamanı DTO'ları (RPC tarafından döndürülen) {#runtime-dtos-returned-by-rpc}

Bu yapılar `omnitron status` JSON çıktısında ve webapp verilerinde görünür.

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

`src/config/types.ts` içinde tanımlanmıştır — tam alan yapıları için oraya başvurun (`AggregatedHealthDto.apps[name]` ayrıca isteğe bağlı `observedAt` alanını da içerir). CLI ve webapp, bunları doğrudan tiplendirilmiş `DaemonClient` aracılığıyla tüketir.

## Doğrulama {#validation}

`defineSystem()`, modül yükleme sırasında `validateProcessTopology` kullanarak senkron doğrulama yapar
(ayrıca `@omnitron-dev/omnitron` ve `@omnitron-dev/omnitron/config` üzerinden de dışa aktarılır):

| Kontrol | Fırlatılan Hata |
| --------------------------------------------- | ----------------------------------------------- |
| `name` eksik veya string değil | `DefineSystemError` |
| `processes` boş | `DefineSystemError('At least one process must be defined')` |
| Düz (plain) olmayan veya numaralandırılamayan (non-enumerable) süreç tanımlayıcıları | `DefineSystemError` (`validateProcessTopology`) |
| `name` içermeyen süreç | `DefineSystemError('Every process must have a name')` |
| `module` içermeyen süreç | `DefineSystemError('Process X must have a module path')` |
| Yinelenen süreç adı | `DefineSystemError('Duplicate process name X')` |
| HTTP portu 1–65535 aralığında bir tam sayı değil | `DefineSystemError('Process X has invalid HTTP port N')` |
| WebSocket portu 1–65535 aralığında bir tam sayı değil | `DefineSystemError('Process X has invalid WebSocket port N')` |
| `instances > 1` ile sabit HTTP/WS portu kullanımı veya çakışan bağlama (bind) adresleri (`0.0.0.0`, `[::]`, kanonikleştirilmiş IPv6) | `DefineSystemError` (`validateProcessTopology`) |
| Geçersiz otomatik ölçeklendirme sınırları (`2 <= instances <= maxInstances` koşulunu sağlamalıdır) | `DefineSystemError` (`validateProcessTopology`) |
| `instances > 1` ile birlikte `activation: 'after-ready'`, eksik `hooks.prepare` veya `afterStart` ile birlikte kullanım | `DefineSystemError` (`validateProcessTopology`) |
| HTTP/WS portu olmayan bir süreçte `rateLimit` veya serileştirilemeyen ilke | `DefineSystemError` (`validateRateLimits`) |

Geçersiz yapılandırmalar `import('bootstrap.js')` aşamasında başarısız olur — daemon
hatayı yüzeye çıkarır ve uygulamayı `errored` olarak işaretler.

## Yükleyici davranışı {#loader-behaviour}

`loader.ts` içindeki `loadEcosystemConfig(cwd)`, **doğrudan `cwd` içinde** `omnitron.config.ts`,
`omnitron.config.js` ve `omnitron.config.mjs` dosyalarını kontrol eder — üst dizinlere
doğru ilerlemez. `omnitron up` çalıştırıldığında çözümleme sırası şu şekildedir:

1. Açıkça belirtilen `--config <path>`.
2. Proje kayıt defterinde açıkça belirtilen `--project <name>`.
3. `cwd` ile eşleşen kayıtlı proje (doğrudan `cwd` içindeki `omnitron.config.ts`).
4. İlk kayıtlı proje, ardından `loadEcosystemConfig(cwd)`.

Proje dizinindeki `omnitron.stacks.json` içinde saklanan kullanıcı tanımlı yığınlar,
`omnitron.config.ts` bildirimlerinin altına birleştirilir (ad çakışmalarında
`config.stacks` önceliklidir). `@omnitron-dev/omnitron/config` ayrıca
`createOmnitronConfigSchema(z)` (`config/default.json` içindeki `omnitron` bloğu için Zod doğrulayıcı),
`loadEcosystemConfigSafe`, `ECOSYSTEM_CONFIG_NOT_FOUND`, `DEFAULT_ECOSYSTEM`, `DEFAULT_PORTS`,
`CLI_VERSION` ve `DAEMON_SERVICE_ID` öğelerini dışa aktarır.

`IEcosystemAppEntry` üzerindeki `cwd` alanı, uygulamayı bildiren
yapılandırmanın dizinine otomatik olarak atanır — uygulama girdisi içindeki
göreli yollar daemon'un çalışma dizinine göre değil, proje köküne göre
çözümlenir. Manuel geçersiz kılma nadiren gerekir.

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

## Kaçınılması gereken yaklaşımlar {#anti-patterns}

- **Gizli bilgileri `omnitron.config.ts` içine koymak.** Bu dosya
  sürüm kontrolüne eklenir. Bunun yerine `omnitron secret set` kullanın ve
  uygulama içinde `process.env` üzerinden okuyun.
- **Aynı uygulamada `bootstrap` ve `script` alanlarını birlikte kullanmak.** Birini seçin:
  yeni kodlar için `bootstrap`, yalnızca eski klasik uygulamalar için `script`
  kullanın.
- **Yığınlar genelinde port numaralarını sabit kodlamak.** Dev ve staging
  ortamlarının aynı sunucuda bir arada çalışabilmesi için `portOffsets` kullanın.
- **`topology.expose` olmadan `instances > 1` kullanmak.** Havuz çalışanları (pool workers),
  `expose` olmadan kardeş süreçler tarafından görünmez. Ya `expose` ekleyin ya da
  havuzu kaldırın.
- **Her yerde `critical: true` kullanmak.** Bu durumda herhangi bir çökme
  daemon'u durdurur. `critical` seçeneğini yalnızca yokluğu dağıtımı gerçekten
  geçersiz kılan tek uygulama için saklayın.
- **Altyapı eklemek için `OmnitronAppConfig` yerine `config/default.json` dosyasını elle düzenlemek.**
  Şema doğrulanmaktadır — bildirimsel yaklaşım doğru yoldur.

## Etkileşimli SSH ilkesi {#interactive-ssh-policy}

`IDaemonConfig.terminal`, bir daemon programatik olarak oluşturulurken veya başlatılırken (`DaemonStartOptions`) `enabled`, `maxSessions`, `maxSessionsPerOwner`, `idleTimeoutMs`, `absoluteTimeoutMs` ve `disconnectTimeoutMs` seçeneklerini kabul eder. Bu ayarlar `omnitron.config.ts` dosyasından okunmaz. Bkz. [SSH ilkesi tablosu ve varsayılanlar](./terminal.md#session-lifetime-and-limits).


## Dosya çalışma alanı dışa aktarımları {#file-workspace-exports}

`~/.omnitron/config.json` içindeki `files` alanı, düğüm başına yönetici dosya erişimini yapılandırır; bir proje ekosistemi ayarı değildir. Belirtilmediğinde daemon işletim sistemi izinleri dahilinde `/` dosya sistemini dışa açar. Dışa aktarımları devre dışı bırakmak için `enabled: false` veya `roots: []` ayarlayın. Açıkça belirtilen bir `roots` dizisi, varsayılanı `{ id, label, path, readOnly?, protectedPaths? }` girdileriyle değiştirir (kök başına en fazla 128 kök-göreli korumalı yol). Yapılandırma örnekleri ve sınırlar için bkz. [Dosya çalışma alanı](./files.md#configure-access-per-node).

## Ayrıca bakınız {#see-also}

- [Mimari](./architecture.md) — bu yapılandırmaların neleri yönettiği
- [Daemon](./daemon.md) — kendi yapılandırması ve yaşam döngüsü
- [Orkestratör](./orchestrator.md) — `defineSystem` yapısının başlatma sırasında
  neye dönüştüğü
- [Altyapı](./infrastructure.md) — `OmnitronAppConfig` derinlemesine incelemesi
- [CLI](./cli.md) — bu yapılandırmayı okuyan komutlar
